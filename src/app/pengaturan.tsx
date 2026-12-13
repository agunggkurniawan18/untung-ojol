import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { buildExport, exportFileName, parseExport, serializeExport } from '../core/backup';
import { formatRupiah, parseRupiahText } from '../core/money';
import { MONTH_NAMES } from '../core/period';
import type { Snapshot } from '../core/types';
import { getDb } from '../data/expo-db';
import { loadSnapshot, replaceAll } from '../data/snapshot';
import { pickJsonFile, shareJsonFile } from '../services/files';
import { getApiKey, maskKey, setApiKey } from '../services/secrets';
import { currentLocalDate, describeError, useLedger } from '../state/store';
import { DEFAULT_MODEL } from '../data/catalog';
import { AppText, Button, Card, Divider, ErrorNote, Screen, SectionLabel } from '../ui/primitives';
import { colors, radius, space } from '../ui/theme';

const DAY_MS = 86_400_000;
const STALE_AFTER_DAYS = 7;

type Job = 'target' | 'key' | 'model' | 'export' | 'import' | null;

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

  const [targetDraft, setTargetDraft] = useState<string | null>(null);
  const [keyDraft, setKeyDraft] = useState('');
  const [keyMask, setKeyMask] = useState('Memuat…');
  const [hasKey, setHasKey] = useState(false);
  const [modelEdit, setModelEdit] = useState<{ draft: string; base: string } | null>(null);
  // Snapshot the clock once; the backup banner does not need to tick while the screen is open.
  const [openedAt] = useState(() => Date.now());
  const [job, setJob] = useState<Job>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getApiKey()
      .then((key) => {
        if (!active) return;
        setHasKey(Boolean(key));
        // Only the mask is kept in component state — never the full key.
        setKeyMask(maskKey(key));
      })
      .catch(() => {
        if (active) setKeyMask('Tidak bisa dibaca');
      });
    return () => {
      active = false;
    };
  }, []);

  const targetParsed = targetDraft === null ? null : parseRupiahText(targetDraft);
  const targetSaveable =
    targetParsed !== null && targetParsed >= 0 && targetParsed !== settings.targetHarian;

  // An edit belongs to the settings value it was typed against. If settings change (save,
  // import), the stale draft stops being shown and the stored model wins.
  const modelDraft =
    modelEdit && modelEdit.base === settings.geminiModel ? modelEdit.draft : settings.geminiModel;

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
      await setApiKey(value);
      setHasKey(true);
      setKeyMask(maskKey(value));
      setKeyDraft('');
      setNotice('API key scan tersimpan. Coba scan sekali untuk memastikan key benar.');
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
            void setApiKey(null)
              .then(() => {
                setHasKey(false);
                setKeyDraft('');
                setKeyMask(maskKey(null));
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
    if (value !== settings.geminiModel) {
      begin('model');
      try {
        await updateSettings({ geminiModel: value });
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

      <SectionLabel>SCAN RIWAYAT</SectionLabel>
      <Card>
        <View style={styles.rowBetween}>
          <AppText variant="heading">API key scan</AppText>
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
            placeholder="Tempel API key baru"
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
          Model Gemini yang dipakai membaca screenshot. Biarkan default kecuali scan mulai gagal
          setelah layanan berubah.
        </AppText>
        <View style={styles.inputRow}>
          <TextInput
            value={modelDraft}
            onChangeText={(text) => setModelEdit({ draft: text, base: settings.geminiModel })}
            placeholder={DEFAULT_MODEL}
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
            disabled={!modelDraft.trim() || modelDraft.trim() === settings.geminiModel || busy}
            loading={job === 'model'}
            onPress={() => void saveModel()}
            style={styles.inputButton}
          />
        </View>
        <AppText variant="caption" tone="dim">
          Tersimpan: {settings.geminiModel}
        </AppText>
      </Card>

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
