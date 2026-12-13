import { Screen, AppText } from '../../ui/primitives';

export default function Placeholder() {
  return (
    <Screen>
      <AppText variant="heading">[id]</AppText>
      <AppText variant="body" tone="muted">
        Layar ini sedang dikerjakan.
      </AppText>
    </Screen>
  );
}
