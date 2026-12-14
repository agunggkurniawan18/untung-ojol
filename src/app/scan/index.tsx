import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { tzOffsetMinutesNow } from '../../core/period';
import { ScanError, type ScanFailureCode } from '../../services/scan-ai';
import type { PickSource } from '../../services/images';
import { runScanFlow, type ScanStage } from '../../services/scan-flow';
import { getApiKey } from '../../services/secrets';
import { useScan } from '../../state/scan';
import { currentLocalDate, describeError, useLedger } from '../../state/store';
import { AppText, Button, Card, ErrorNote, IconButton, Screen, SectionLabel } from '../../ui/primitives';
import { colors, space } from '../../ui/theme';

type BusyStage = 'pick' | ScanStage;

const STAGE_TEXT: Record<BusyStage, string> = {
  pick: 'Menunggu gambar dipilih…',
  prepare: 'Menyiapkan gambar…',
  read: 'Membaca transaksi di gambar… bisa sampai 30 detik',
};

const ACTIONS: {
  pick: PickSource;
  label: string;
  hint: string;
  variant: 'primary' | 'secondary';
}[] = [
  {
    pick: 'screenshot',
    label: 'Pilih screenshot riwayat',
    hint: 'Banyak transaksi sekaligus, dari galeri',
    variant: 'primary',
  },
  {
    pick: 'receipt',
    label: 'Foto struk',
    hint: 'Bensin, servis, parkir — langsung dari kamera',
    variant: 'secondary',
  },
  {
    pick: 'receipt_gallery',
    label: 'Pilih foto struk',
    hint: 'Struk yang sudah difoto sebelumnya',
    variant: 'secondary',
  },
];

interface Failure {
  code: ScanFailureCode;
  message: string;
  pick: PickSource;
}

/** Read the clock outside render so the component stays pure. */
function scanClock(): { today: string; tzOffsetMinutes: number } {
  const now = Date.now();
  return { today: currentLocalDate(now), tzOffsetMinutes: tzOffsetMinutesNow(now) };
}

export default function ScanScreen() {
  const categories = useLedger((state) => state.categories);
  const transactions = useLedger((state) => state.transactions);
  const settings = useLedger((state) => state.settings);
  const setDrafts = useScan((state) => state.setDrafts);

  const [busy, setBusy] = useState<{ pick: PickSource; stage: BusyStage } | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  const provider = settings.scanProvider;
  const [keyProvider, setKeyProvider] = useState<typeof provider | null>(null);

  useEffect(() => {
    let active = true;
    if (provider === 'ondevice') {
      return () => {
        active = false;
      };
    }
    void getApiKey(provider).then((key) => {
      if (!active) return;
      setKeyProvider(provider);
      setHasKey(Boolean(key));
    });
    return () => {
      active = false;
    };
  }, [provider]);

  const start = async (pick: PickSource) => {
    if (busy) return;
    setFailure(null);
    setBusy({ pick, stage: 'pick' });

    try {
      const clock = scanClock();
      const result = await runScanFlow(
        pick,
        {
          today: clock.today,
          tzOffsetMinutes: clock.tzOffsetMinutes,
          categories,
          transactions,
          provider: settings.scanProvider,
          geminiModel: settings.geminiModel,
          deepseekModel: settings.deepseekModel,
          openrouterModel: settings.openrouterModel,
        },
        { onStage: (stage) => setBusy({ pick, stage }) },
      );

      // The driver closed the picker: nothing to do, nothing was stored.
      if (!result) return;

      setDrafts(result.drafts, result.source);
      router.push('/scan/konfirmasi');
    } catch (error) {
      if (error instanceof ScanError) {
        setFailure({ code: error.code, message: error.message, pick });
      } else {
        setFailure({ code: 'bad_response', message: describeError(error), pick });
      }
    } finally {
      setBusy(null);
    }
  };

  const needsKeyFix = failure?.code === 'no_key' || failure?.code === 'auth';

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton
          label="Kembali"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </IconButton>
        <View style={styles.flex}>
          <AppText variant="micro" tone="dim">
            SCAN
          </AppText>
          <AppText variant="title">Scan riwayat</AppText>
        </View>
      </View>

      <Card>
        <AppText variant="body" tone="muted">
          Pilih screenshot riwayat Gojek/Grab atau foto struk bensin, servis, dan parkir. Aplikasi
          membaca nominal, tanggal, dan judulnya, lalu menampilkan draf di layar Konfirmasi scan.
          Tidak ada yang tersimpan sebelum kamu menekan Simpan.
        </AppText>
        <AppText variant="caption" tone="dim">
          {provider === 'ondevice'
            ? 'Pembacaan: Di HP (offline, tanpa key).'
            : `Pembacaan: ${provider === 'deepseek' ? 'DeepSeek' : provider === 'openrouter' ? 'OpenRouter (gratis)' : 'Gemini'} · ubah di Pengaturan.`}
        </AppText>
      </Card>

      {provider !== 'ondevice' && keyProvider === provider && hasKey === false ? (
        <Card tone="accent">
          <AppText variant="label" tone="accent">
            API key scan belum diisi
          </AppText>
          <AppText variant="body" tone="muted">
            {`Scan dengan ${provider === 'deepseek' ? 'DeepSeek' : provider === 'openrouter' ? 'OpenRouter' : 'Gemini'} butuh API key. Tanpa key, semua fitur lain tetap jalan — catat manual lewat tombol +, atau ganti ke pembacaan Di HP yang tidak butuh key.`}
          </AppText>
          <Button
            label="Buka Pengaturan"
            variant="secondary"
            onPress={() => router.push('/pengaturan')}
          />
        </Card>
      ) : null}

      <SectionLabel>PILIH GAMBAR</SectionLabel>
      <Card style={styles.actions}>
        {ACTIONS.map((action) => (
          <View key={action.pick} style={styles.action}>
            <Button
              label={action.label}
              variant={action.variant}
              onPress={() => void start(action.pick)}
              disabled={Boolean(busy)}
              loading={busy?.pick === action.pick}
              icon={
                <Ionicons
                  name={
                    action.pick === 'screenshot'
                      ? 'images-outline'
                      : action.pick === 'receipt'
                        ? 'camera-outline'
                        : 'image-outline'
                  }
                  size={20}
                  color={action.variant === 'primary' ? colors.accentInk : colors.text}
                />
              }
            />
            <AppText variant="caption" tone="dim">
              {action.hint}
            </AppText>
          </View>
        ))}
      </Card>

      {busy ? (
        <Card style={styles.busy}>
          <ActivityIndicator color={colors.accent} />
          <View style={styles.flex}>
            <AppText variant="heading">{STAGE_TEXT[busy.stage]}</AppText>
            <AppText variant="caption" tone="dim">
              Jangan tutup layar ini.
            </AppText>
          </View>
        </Card>
      ) : null}

      {failure && !busy ? (
        <Card style={styles.errorCard}>
          <ErrorNote message={failure.message} />
          <AppText variant="caption" tone="dim">
            {`Diagnostik: ${failure.code} · ${provider} · ${failure.pick}`}
          </AppText>
          {needsKeyFix ? (
            <Button
              label="Buka Pengaturan"
              variant="secondary"
              onPress={() => router.push('/pengaturan')}
            />
          ) : (
            <Button
              label="Coba lagi"
              variant="secondary"
              onPress={() => void start(failure.pick)}
            />
          )}
        </Card>
      ) : null}

      <AppText variant="caption" tone="dim">
        Yang dikirim hanya gambar yang kamu pilih. Hasil scan selalu lewat Konfirmasi scan dulu.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  actions: { gap: space.md },
  action: { gap: space.xs },
  busy: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  errorCard: { gap: space.md },
});
