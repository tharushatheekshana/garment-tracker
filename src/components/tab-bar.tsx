import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontFamily, Palette } from '@/constants/theme';

export type TabName = 'Home' | 'Shipments' | 'Alerts' | 'Profile';
export type TabBarRole = 'officer' | 'manager';

type TabItem = {
  label: TabName;
  icon: number;
  activeIcon?: number;
};

const BASE_TABS: readonly TabItem[] = [
  {
    label: 'Home',
    icon: require('@/assets/images/manager/tab-home-inactive.svg'),
    activeIcon: require('@/assets/images/dispatch/tab-home.svg'),
  },
  {
    label: 'Shipments',
    icon: require('@/assets/images/dispatch/tab-shipments.svg'),
  },
  {
    label: 'Alerts',
    icon: require('@/assets/images/dispatch/tab-alerts.svg'),
    activeIcon: require('@/assets/images/manager/tab-alerts-active.svg'),
  },
  {
    label: 'Profile',
    icon: require('@/assets/images/dispatch/tab-profile.svg'),
    activeIcon: require('@/assets/images/account/tab-profile-active.svg'),
  },
];

export function TabBar({
  active = 'Home',
  role = 'officer',
  officer = false,
  onScanPress,
  onHomePress,
  onTabPress,
}: {
  active?: TabName;
  role?: TabBarRole;
  officer?: boolean;
  onScanPress?: () => void;
  onHomePress?: () => void;
  onTabPress?: (tab: TabName) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const entries: readonly (TabItem | null)[] =
    role === 'manager'
      ? BASE_TABS
      : [BASE_TABS[0], BASE_TABS[1], null, BASE_TABS[2], BASE_TABS[3]];

  const handlePress = (label: TabName) => {
    if (onTabPress) {
      onTabPress(label);
      return;
    }
    if (label === 'Home') {
      if (onHomePress) {
        onHomePress();
      } else if (officer) {
        router.navigate('/gate-officer');
      }
      return;
    }
    if (label === 'Shipments' && officer) {
      router.navigate('/shipments');
      return;
    }
    if (label === 'Profile') {
      router.navigate('/profile');
    }
  };

  const handleScanPress = onScanPress ?? (officer ? () => router.navigate('/scan') : undefined);

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, 22) }]}>
      {entries.map((tab) => {
        if (!tab) {
          return (
            <View key="scan" style={styles.item}>
              <Pressable
                onPress={handleScanPress}
                style={({ pressed }) => [
                  styles.scan,
                  officer && { top: -20 },
                  pressed && { opacity: 0.88 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Scan">
                <Image
                  source={require('@/assets/images/dispatch/tab-scan.svg')}
                  style={styles.scanIcon}
                />
              </Pressable>
            </View>
          );
        }

        const isSelected = tab.label === active;
        const isDisabled = officer && !onTabPress && tab.label === 'Alerts';
        const iconSource =
          officer && tab.label === 'Home' && !isSelected
            ? require('@/assets/images/gate/tab-home.svg')
            : officer && tab.label === 'Shipments' && isSelected
              ? require('@/assets/images/gate/tab-shipments.svg')
              : isSelected && tab.activeIcon
                ? tab.activeIcon
                : tab.icon;

        return (
          <Pressable
            key={tab.label}
            onPress={isDisabled ? undefined : () => handlePress(tab.label)}
            disabled={isDisabled}
            style={styles.item}
            accessibilityRole="tab"
            aria-selected={isSelected}
            aria-disabled={isDisabled}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}>
            {isSelected && <View style={styles.indicator} />}
            <Image source={iconSource} style={styles.icon} />
            <Text style={[styles.label, isSelected && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Palette.bgSurface,
    borderTopWidth: 0.8,
    borderTopColor: Palette.borderDefault,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  item: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 },
  indicator: {
    position: 'absolute',
    top: -8,
    width: 36,
    height: 4,
    backgroundColor: Palette.bgAccent,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  icon: { width: 24, height: 24 },
  label: { fontFamily: FontFamily.body, fontSize: 12, color: Palette.textMuted },
  labelActive: { color: Palette.textPrimary },
  scan: {
    position: 'absolute',
    top: -30,
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 2.4,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.bgAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanIcon: { width: 30, height: 30 },
});
