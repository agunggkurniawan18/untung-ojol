import { Ionicons } from '@expo/vector-icons';
import { Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space } from '../../ui/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Android 16 forces edge-to-edge: the tab bar sits over the gesture nav bar,
  // so its height has to grow by the bottom inset or the labels get clipped.
  const tabBarHeight = 68 + insets.bottom;

  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textDim,
          tabBarStyle: {
            backgroundColor: colors.bgElevated,
            borderTopColor: colors.border,
            height: tabBarHeight,
            paddingTop: 8,
            paddingBottom: insets.bottom,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Beranda',
            tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="riwayat"
          options={{
            title: 'Riwayat',
            tabBarIcon: ({ color, size }) => <Ionicons name="list" size={size} color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="statistik"
          options={{
            title: 'Statistik',
            tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart" size={size} color={String(color)} />,
          }}
        />
      </Tabs>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tambah transaksi"
        onPress={() => router.push('/entri')}
        style={({ pressed }) => [
          styles.fab,
          { bottom: tabBarHeight + 18 },
          pressed && { transform: [{ scale: 0.96 }] },
        ]}
      >
        <Ionicons name="add" size={32} color={colors.accentInk} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  fab: {
    position: 'absolute',
    right: space.xl,
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
});
