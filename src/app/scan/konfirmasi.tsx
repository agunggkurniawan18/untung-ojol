import { Screen, AppText } from '../../ui/primitives';

export default function Placeholder() {
  return (
    <Screen>
      <AppText variant="heading">konfirmasi</AppText>
      <AppText variant="body" tone="muted">
        Layar ini sedang dikerjakan.
      </AppText>
    </Screen>
  );
}
