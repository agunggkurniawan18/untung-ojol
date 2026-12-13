import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { buildExport, exportFileName, parseExport, serializeExport } from '../core/backup';
import { buildWorkbook, excelFileName } from '../core/export/excel';
import { buildXlsx, bytesToBase64 } from '../core/export/xlsx';
import { formatRupiah, parseRupiahText } from '../core/money';
import { MONTH_NAMES } from '../core/period';
import type { ScanProvider, Snapshot } from '../core/types';
import { getDb } from '../data/expo-db';
import { loadSnapshot, replaceAll } from '../data/snapshot';
import { pickJsonFile, shareBinaryFile, shareJsonFile } from '../services/files';
import { getApiKey, maskKey, setApiKey } from '../services/secrets';
import { currentLocalDate, describeError, useLedger } from '../state/store';
import {
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_MODEL,
  DEFAULT_OPENROUTER_MODEL,
} from '../data/catalog';
import { Segmented } from '../ui/parts';
import { AppText, Button, Card, Divider, ErrorNote, Screen, SectionLabel } from '../ui/primitives';
import { colors, radius, space } from '../ui/theme';

const DAY_MS = 86_400_000;

const PROVIDER_LABEL: Record<ScanProvider, string> = {
  ondevice: 'Di HP',
  gemini: 'Gemini',
  deepseek: 'DeepSeek',
  openrouter: 'Gratis',
};

const PROVIDER_KEY_HINT: Record<ScanProvider, string> = {
  ondevice: 'Tidak perlu API key dan tidak perlu internet. Gambar dibaca langsung oleh HP.',
  gemini: 'Key dari aistudio.google.com → Get API key. Ada kuota gratis harian.',
  deepseek: 'Key dari platform.deepseek.com → API keys. Berbayar per pemakaian.',
  openrouter: 'Key dari openrouter.ai/keys. Pilih model berakhiran :free supaya tidak kena biaya.',
};

const PROVIDER_MODEL_NOTE: Record<ScanProvider, string> = {
  ondevice: 'Pembacaan memakai mesin teks bawaan Android (ML Kit), jadi tidak ada model yang bisa dipilih.',
  gemini:
    'Model Gemini yang dipakai membaca screenshot. Biarkan default kecuali scan mulai gagal setelah layanan berubah.',
  deepseek:
    'Model DeepSeek yang dipakai membaca gambar. "deepseek-flash" menerima gambar base64 dan cukup untuk screenshot riwayat.',
  openrouter:
    'Model lewat OpenRouter. Pilih yang berakhiran :free (contoh nemotron-3.5-super-vl:free). Model gratis punya kuota harian dan antrean.',
};
const STALE_AFTER_DAYS = 7;

type Job = 'target' | 'provider' | 'key' | 'model' | 'export' | 'excel' | 'import' | null;

/** Age of the last backup in whole local days, or null when it never happened (or is unreadable). */
function backupAgeDays(lastExportAt: string | null, now: number): number | null {
  if (!lastExportAt) return null;
  const time = Date.parse(lastExportAt);
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now - time) / DAY_MS));
}

function formatBackupTime(lastExportAt: string | null): string {
  if (!lastExportAt) return 'Belum pernah';
  const date = new Date(lastExportAt);
  if (Number.isNaN(date.getTime())) return 'Tidak diketahui';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}, ${hh}.${mm}`;
}

export default function PengaturanScreen() {
  const settings = useLedger((state) => state.settings);
  const updateSettings = useLedger((state) => state.updateSettings);
  const transactions = useLedger((state) => state.transactions);
  const categories = useLedger((state) => state.categories);
  const wallets = useLedger((state) => state.wallets);
  const shifts = useLedger((state) => state.shifts);

  const [targetDraft, setTargetDraft] = useState<string | null>(null);
  const [keyDraft, setKeyDraft] = useState('');
  // Tied to the provider it was read for, so switching provider never shows a stale key.
  const [keyInfo, setKeyInfo] = useState<{
    provider: ScanProvider;
    mask: string;
    has: boolean;
  } | null>(null);
  const [modelEdit, setModelEdit] = useState<{ draft: string; base: string } | null>(null);
  // Snapshot the clock once; the backup banner does not need to tick while the screen is open.
  const [openedAt] = useState(() => Date.now());
  const [job, setJob] = useState<Job>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const provider: ScanProvider = settings.scanProvider;
  const activeModel =
    provider === 'deepseek'
      ? settings.deepseekModel
      : provider === 'openrouter'
        ? settings.openrouterModel
        : provider === 'ondevice'
          ? 'mlkit-text-recognition'
          : settings.geminiModel;
  const defaultModel =
    provider === 'deepseek'
      ? DEFAULT_DEEPSEEK_MODEL
      : provider === 'openrouter'
        ? DEFAULT_OPENROUTER_MODEL
        : provider === 'ondevice'
          ? 'mlkit-text-recognition'
          : DEFAULT_MODEL;

  useEffect(() => {
    let active = true;
    void getApiKey(provider)
      .then((key) => {
        if (!active) return;
        // Only the mask is kept in component state — never the full key.
        setKeyInfo({ provider, mask: maskKey(key), has: Boolean(key) });
        setKeyDraft('');
      })
      .catch(() => {
        if (active) setKeyInfo({ provider, mask: 'Tidak bisa dibaca', has: false });
      });
    return () => {
      active = false;
    };
  }, [provider]);

  const keyReady = keyInfo?.provider === provider;
  const keyMask = keyReady ? keyInfo.mask : 'Memuat…';
  const hasKey = keyReady ? keyInfo.has : false;

  async function changeProvider(next: ScanProvider) {
    if (next === provider) return;
    begin('provider');
    try {
      await updateSettings({ scanProvider: next });
      setModelEdit(null);
      setNotice(`Scan sekarang memakai ${PROVIDER_LABEL[next]}.`);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setJob(null);
    }
  }

  const targetParsed = targetDraft === null ? null : parseRupiahText(targetDraft);
  const targetSaveable =
    targetParsed !== null && targetParsed >= 0 && targetParsed !== settings.targetHarian;

  // An edit belongs to the settings value it was typed against. If settings change (save,
  // import), the stale draft stops being shown and the stored model wins.
  const modelDraft = modelEdit && modelEdit.base === activeModel ? modelEdit.draft : activeModel;

  const ageDays = backupAgeDays(settings.lastExportAt, openedAt);
  const backupStale = ageDays === null || ageDays >= STALE_AFTER_DAYS;
  const busy = job !== null;
  const version = Constants.expoConfig?.version ?? 'tidak diketahui';

  const begin = (next: Job) => {
    setJob(next);
    setError(null);
    setNotice(null);
  };

  async function saveTarget() {
    if (!targetSaveable || targetParsed === null) return;
    begin('target');
    try {
      await updateSettings({ targetHarian: targetParsed });
      setTargetDraft(null);
      setNotice(`Target harian disimpan: ${formatRupiah(targetParsed)}.`);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setJob(null);
    }
  }

  async function saveKey() {
    const value = keyDraft.trim();
    if (!value) {
      setError('Tempel API key dulu sebelum menyimpan.');
      return;
    }
    begin('key');
    try {
      await setApiKey(provider, value);
      setKeyInfo({ provider, mask: maskKey(value), has: true });
      setKeyDraft('');
      setNotice(
        `API key ${PROVIDER_LABEL[provider]} tersimpan. Coba scan sekali untuk memastikan key benar.`,
      );
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setJob(null);
    }
  }

  function removeKey() {
    Alert.alert(
      'Hapus API key scan?',
      'Scan screenshot tidak bisa dipakai sampai kamu mengisi key lagi. Mencatat transaksi manual tetap jalan seperti biasa.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            begin('key');
            void setApiKey(provider, null)
              .then(() => {
                setKeyInfo({ provider, mask: maskKey(null), has: false });
                setKeyDraft('');
                setNotice('API key scan dihapus.');
              })
              .catch((caught: unknown) => setError(describeError(caught)))
              .finally(() => setJob(null));
          },
        },
      ],
    );
  }

  async function saveModel() {
    const value = modelDraft.trim();
    if (!value) {
      setError('Nama model scan tidak boleh kosong.');
      return;
    }
    if (value !== activeModel) {
      begin('model');
      try {
        await updateSettings(
          provider === 'deepseek'
            ? { deepseekModel: value }
            : provider === 'openrouter'
              ? { openrouterModel: value }
              : { geminiModel: value },
        );
        setModelEdit(null);
        setNotice(`Model scan disimpan: ${value}.`);
      } catch (caught) {
        setError(describeError(caught));
      } finally {
        setJob(null);
      }
    }
  }

  async function exportBackup() {
    if (busy) return;
    begin('export');
    try {
      const db = await getDb();
      const snapshot = await loadSnapshot(db);
      const exportedAt = new Date().toISOString();
      const fileName = exportFileName(currentLocalDate());
      await shareJsonFile(fileName, serializeExport(buildExport(snapshot, exportedAt)));
      await updateSettings({ lastExportAt: exportedAt });
      setNotice(`Cadangan dibuat: ${fileName} (${snapshot.transactions.length} transaksi).`);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setJob(null);
    }
  }

  async function exportExcel() {
    if (busy) return;
    if (transactions.length === 0) {
      setError('Belum ada transaksi untuk diekspor.');
      return;
    }
    begin('excel');
    try {
      const sheets = buildWorkbook(transactions, categories, wallets, shifts);
      const bytes = buildXlsx(sheets);
      const fileName = excelFileName(currentLocalDate());
      await shareBinaryFile(
        fileName,
        bytesToBase64(bytes),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      setNotice(`File Excel dibuat: ${fileName} (${transactions.length} transaksi).`);
    } catch (caught) {
      setError(describeError(caught));
    } finally {
      setJob(null);
    }
  }

  async function applyImport(snapshot: Snapshot) {
    begin('import');
    try {
      const db = await getDb();
      await replaceAll(db, snapshot);
      await useLedger.getState().reload();
      setNotice(`Data dipulihkan: ${snapshot.transactions.length} transaksi.`);
    } catch (caught) {
      setError(`${describeError(caught)} Data lama tidak diubah.`);
    } finally {
      setJob(null);
    }
  }

  async function importBackup() {
    if (busy) return;
    begin('import');
    try {
      const picked = await pickJsonFile();
      if (!picked) {
        setJob(null);
        return;
      }
      const result = parseExport(picked.text);
      if (!result.ok) {
        setError(`${result.error}. Data lama tidak diubah.`);
        setJob(null);
        return;
      }
      setJob(null);
      Alert.alert(
        'Ganti semua data?',
        `File ${picked.name} berisi ${result.snapshot.transactions.length} transaksi dan akan menggantikan seluruh dompet, kategori, transaksi, shift, dan pengaturan di HP ini.`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Impor sekarang',
            style: 'destructive',
            onPress: () => void applyImport(result.snapshot),
          },
        ],
      );
    } catch (caught) {
      setError(describeError(caught));
      setJob(null);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <AppText variant="title">Pengaturan</AppText>
      </View>

      {error ? <ErrorNote message={error} /> : null}
      {notice ? (
        <View style={styles.notice}>
          <AppText variant="caption" tone="income">
            {notice}
          </AppText>
        </View>
      ) : null}

      {backupStale ? (
        <Card style={styles.warning}>
          <View style={styles.warningHead}>
            <Ionicons name="warning-outline" size={18} color={colors.accent} />
            <AppText variant="label" tone="accent">
              {ageDays === null
                ? 'Belum pernah mencadangkan'
                : `Sudah ${ageDays} hari tanpa cadangan`}
            </AppText>
          </View>
          <AppText variant="body" tone="muted">
            Kalau HP hilang atau rusak, seluruh catatan ikut hilang. Satu file JSON bisa disimpan ke
            Google Drive atau dikirim ke diri sendiri.
          </AppText>
          <Button
            label={job === 'export' ? 'Menyiapkan…' : 'Buat cadangan sekarang'}
            variant="primary"
            loading={job === 'export'}
            disabled={busy}
            onPress={() => void exportBackup()}
          />
        </Card>
      ) : null}

      <SectionLabel>TARGET HARIAN</SectionLabel>
      <Card>
        <AppText variant="body" tone="muted">
          Untung yang kamu kejar tiap hari. Dipakai di Beranda untuk progress dan di Statistik untuk
          rata-rata per hari kerja.
        </AppText>
        <View style={styles.inputRow}>
          <TextInput
            value={targetDraft ?? formatRupiah(settings.targetHarian)}
            onChangeText={(text) => setTargetDraft(text.replace(/[^\d]/g, ''))}
            onFocus={() => setTargetDraft(String(settings.targetHarian))}
            onBlur={() => {
              if (targetDraft !== null && parseRupiahText(targetDraft) === settings.targetHarian) {
                setTargetDraft(null);
              }
            }}
            onSubmitEditing={() => void saveTarget()}
            keyboardType="number-pad"
            returnKeyType="done"
            placeholder="150000"
            placeholderTextColor={colors.textDim}
            accessibilityLabel="Target harian dalam rupiah"
            style={styles.input}
            maxLength={12}
          />
          <Button
            label="Simpan"
            variant="secondary"
            disabled={!targetSaveable || busy}
            loading={job === 'target'}
            onPress={() => void saveTarget()}
            style={styles.inputButton}
          />
        </View>
        <AppText variant="caption" tone={targetParsed === null && targetDraft !== null ? 'expense' : 'dim'}>
          {targetDraft === null
            ? `Tersimpan: ${formatRupiah(settings.targetHarian)}`
            : targetParsed === null
              ? 'Nominal belum terbaca. Ketik angka, misalnya 175000.'
              : `Akan disimpan: ${formatRupiah(targetParsed)}`}
        </AppText>
      </Card>

      <SectionLabel>LAYANAN SCAN</SectionLabel>
      <Card>
        <AppText variant="body" tone="muted">
          Pembaca screenshot dan struk. Pilih yang gratis kalau tidak mau keluar biaya: Gemini punya
          kuota gratis harian, dan OpenRouter menyediakan model vision berakhiran <AppText variant="caption">:free</AppText>.
          DeepSeek berbayar per pemakaian. Ketiganya hanya menerima gambar yang kamu pilih.
        </AppText>
        <Segmented
          options={[
            { value: 'ondevice' as const, label: 'Di HP' },
            { value: 'gemini' as const, label: 'Gemini' },
            { value: 'openrouter' as const, label: 'Gratis' },
            { value: 'deepseek' as const, label: 'Bayar' },
          ]}
          value={provider}
          onChange={(next) => void changeProvider(next)}
        />
        <AppText variant="caption" tone="dim">
          {PROVIDER_KEY_HINT[provider]}
        </AppText>
      </Card>

      {provider === 'ondevice' ? (
        <Card>
          <AppText variant="heading">Tanpa key, tanpa internet</AppText>
          <AppText variant="body" tone="muted">
            Gambar dibaca di HP dengan ML Kit. Tidak ada data yang dikirim keluar. Hasilnya lebih
            kasar daripada model AI: nominal dan waktu biasanya benar, judul kadang terpotong, jadi
            periksa di layar Konfirmasi scan sebelum menyimpan.
          </AppText>
        </Card>
      ) : null}

      {provider === 'ondevice' ? null : (
      <>
      <SectionLabel>SCAN RIWAYAT</SectionLabel>
      <Card>
        <View style={styles.rowBetween}>
          <AppText variant="heading">
            {`API key ${PROVIDER_LABEL[provider]}`}
          </AppText>
          <AppText variant="caption" tone={hasKey ? 'muted' : 'dim'}>
            {keyMask}
          </AppText>
        </View>
        <AppText variant="body" tone="muted">
          Key ini hanya dipakai untuk mengirim gambar screenshot ke layanan scan. Tidak ada data
          keuangan lain yang dikirim, dan key tidak pernah ditampilkan utuh.
        </AppText>
        <View style={styles.inputRow}>
          <TextInput
            value={keyDraft}
            onChangeText={setKeyDraft}
            placeholder={provider === 'deepseek' ? 'sk-...' : provider === 'openrouter' ? 'sk-or-...' : 'AIza...'}
            placeholderTextColor={colors.textDim}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel="API key scan baru"
            style={styles.input}
          />
          <Button
            label="Simpan"
            variant="secondary"
            disabled={!keyDraft.trim() || busy}
            loading={job === 'key'}
            onPress={() => void saveKey()}
            style={styles.inputButton}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hapus API key scan"
          onPress={removeKey}
          disabled={!hasKey || busy}
          style={({ pressed }) => [
            styles.removeKey,
            { opacity: !hasKey || busy ? 0.4 : pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <AppText variant="label" tone="expense">
            Hapus API key
          </AppText>
        </Pressable>
      </Card>

      <SectionLabel>MODEL SCAN</SectionLabel>
      <Card>
        <AppText variant="body" tone="muted">
          {PROVIDER_MODEL_NOTE[provider]}
        </AppText>
        <View style={styles.inputRow}>
          <TextInput
            value={modelDraft}
            onChangeText={(text) => setModelEdit({ draft: text, base: activeModel })}
            placeholder={defaultModel}
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel="Nama model scan"
            style={styles.input}
          />
          <Button
            label="Simpan"
            variant="secondary"
            disabled={!modelDraft.trim() || modelDraft.trim() === activeModel || busy}
            loading={job === 'model'}
            onPress={() => void saveModel()}
            style={styles.inputButton}
          />
        </View>
        <AppText variant="caption" tone="dim">
          Tersimpan: {activeModel}
        </AppText>
      </Card>
      </>
      )}

      <SectionLabel>CADANGAN</SectionLabel>
      <Card>
        <View style={styles.rowBetween}>
          <AppText variant="body" tone="muted">
            Terakhir cadangan
          </AppText>
          <AppText variant="body">{formatBackupTime(settings.lastExportAt)}</AppText>
        </View>
        <Divider />
        <AppText variant="body" tone="muted">
          Export membuat satu file JSON berisi dompet, kategori, transaksi, shift, dan pengaturan.
          Import mengganti seluruh data di HP ini dengan isi file tersebut.
        </AppText>
        <Button
          label={job === 'excel' ? 'Menyiapkan Excel…' : 'Export ke Excel (.xlsx)'}
          variant="secondary"
          loading={job === 'excel'}
          disabled={busy || transactions.length === 0}
          onPress={() => void exportExcel()}
        />
        <AppText variant="caption" tone="dim">
          Dua sheet: Transaksi (satu baris per transaksi, nominal sebagai angka) dan Ringkasan
          Harian. Bisa langsung dibuka di Excel atau Google Sheets.
        </AppText>
        <Divider />
        <Button
          label={job === 'export' ? 'Menyiapkan file…' : 'Export / bagikan cadangan'}
          loading={job === 'export'}
          disabled={busy}
          onPress={() => void exportBackup()}
        />
        <Button
          label={job === 'import' ? 'Membaca file…' : 'Import dari file'}
          variant="secondary"
          loading={job === 'import'}
          disabled={busy}
          onPress={() => void importBackup()}
        />
        <AppText variant="caption" tone="dim">
          File asing, JSON rusak, atau versi yang tidak dikenal ditolak tanpa mengubah data lama.
        </AppText>
      </Card>

      <SectionLabel>TENTANG</SectionLabel>
      <Card>
        <View style={styles.rowBetween}>
          <AppText variant="body" tone="muted">
            Versi aplikasi
          </AppText>
          <AppText variant="body">{version}</AppText>
        </View>
        <Divider />
        <AppText variant="caption" tone="dim">
          Semua datamu tersimpan di HP ini. Tidak ada akun, tidak ada server, tidak ada pelacakan.
          Satu-satunya koneksi keluar adalah gambar yang kamu pilih sendiri saat scan.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  back: {
    width: 44,
    height: 44,
    marginLeft: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  notice: {
    borderWidth: 1,
    borderColor: colors.income,
    backgroundColor: 'rgba(66, 217, 140, 0.08)',
    borderRadius: radius.sm,
    padding: space.md,
  },
  warning: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 201, 74, 0.07)',
  },
  warningHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgElevated,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  inputButton: { minHeight: 52, paddingHorizontal: space.lg },
  removeKey: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
