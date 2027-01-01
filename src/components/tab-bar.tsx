import { Image } from 'expo-image';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type AppPalette, FontFamily } from '@/constants/theme';
import { type AppRole, useRole } from '@/contexts/role-context';
import { useTheme, useThemedStyles } from '@/contexts/theme-context';
import { RECEIVING_OFFICER } from '@/data/receiving-transfers';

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
    activeIcon: require('@/assets/images/gate/tab-shipments.svg'),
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

const HOME_ROUTES: Record<AppRole, '/' | '/gate' | '/receiving' | '/manager'> = {
  dispatch: '/',
  gate: '/gate',
  receiving: '/receiving',
  manager: '/manager',
};

function activeTabForPathname(pathname: string): TabName | null {
  if (
    pathname === '/' ||
    pathname === '/index' ||
    pathname === '/gate' ||
    pathname === '/receiving' ||
    pathname === '/manager'
  ) {
    return 'Home';
  }
  if (
    pathname === '/dispatch/my-dispatches' ||
    pathname === '/gate/shipments' ||
    pathname === '/receiving/incoming' ||
    pathname === '/receiving/shipments' ||
    pathname === '/manager/shipments'
  ) {
    return 'Shipments';
  }
  if (pathname === '/alerts' || pathname === '/manager/alerts') {
    return 'Alerts';
  }
  if (pathname === '/profile') {
    return 'Profile';
  }
  return null;
}

export function TabBar({
  active = 'Home',
  role = 'officer',
  preview = false,
  onScanPress,
  onTabPress,
}: {
  active?: TabName;
  role?: TabBarRole;
  preview?: boolean;
  onScanPress?: () => void;
  onTabPress?: (tab: TabName) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { isDark, palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const entries: readonly (TabItem | null)[] =
    role === 'manager'
      ? BASE_TABS
      : [BASE_TABS[0], BASE_TABS[1], null, BASE_TABS[2], BASE_TABS[3]];

  const showPreviewChrome = Platform.OS === 'web' && preview;

  return (
    <View style={[styles.barWrap, showPreviewChrome && styles.barWrapPreview]}>
      <View
        style={[
          styles.bar,
          showPreviewChrome && styles.barPreview,
          { paddingBottom: showPreviewChrome ? 22 : Math.max(bottom, 22) },
        ]}>
        {entries.map((tab) => {
          if (!tab) {
            return (
              <View key="scan" style={styles.item}>
                <Pressable
                  onPress={onScanPress}
                  style={({ pressed }) => [styles.scan, pressed && styles.scanPressed]}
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
          const iconSource = isSelected && tab.activeIcon ? tab.activeIcon : tab.icon;

          return (
            <Pressable
              key={tab.label}
              onPress={() => onTabPress?.(tab.label)}
              style={({ pressed }) => [styles.item, pressed && !isSelected && styles.itemPressed]}
              accessibilityRole="tab"
              aria-selected={isSelected}
              accessibilityState={{ selected: isSelected }}>
              {isSelected && <View style={styles.indicator} />}
              <Image
                source={iconSource}
                style={styles.icon}
                tintColor={
                  isDark ? (isSelected ? palette.textPrimary : palette.textMuted) : undefined
                }
              />
              <Text style={[styles.label, isSelected && styles.labelActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
        {showPreviewChrome ? <View pointerEvents="none" style={styles.homeIndicator} /> : null}
      </View>
    </View>
  );
}

export function PersistentTabBar() {
  const pathname = usePathname();
  const { preview } = useGlobalSearchParams<{ preview?: string }>();
  const { role } = useRole();

  const activeTab = activeTabForPathname(pathname);
  if (!activeTab) return null;

  const isPreview = pathname === '/gate/shipments' && !!preview;
  const tabBarRole: TabBarRole = role === 'manager' ? 'manager' : 'officer';

  const handleTabPress = (tab: TabName) => {
    if (tab === 'Home') {
      const target = HOME_ROUTES[role];
      if (pathname !== target) router.replace(target);
      return;
    }
    if (tab === 'Shipments') {
      const target =
        role === 'dispatch'
          ? '/dispatch/my-dispatches'
          : role === 'receiving'
            ? '/receiving/incoming'
            : role === 'manager'
              ? '/manager/shipments'
              : '/gate/shipments';
      if (pathname !== target) router.replace(target);
      return;
    }
    if (tab === 'Alerts') {
      const target = role === 'manager' ? '/manager/alerts' : '/alerts';
      if (pathname !== target) router.replace(target);
      return;
    }
    if (tab === 'Profile') {
      if (pathname !== '/profile') router.replace('/profile');
    }
  };

  const handleScanPress = () => {
    if (role === 'gate') {
      router.push('/gate/scan');
      return;
    }
    if (role === 'receiving') {
      router.push({
        pathname: '/gate/scanner',
        params: { mode: 'entry', gate: RECEIVING_OFFICER.plantShort },
      });
      return;
    }
    router.push('/gate/scanner');
  };

  return (
    <TabBar
      active={activeTab}
      role={tabBarRole}
      preview={isPreview}
      onTabPress={handleTabPress}
      onScanPress={handleScanPress}
    />
  );
}

const createStyles = (Palette: AppPalette, isDark: boolean) => ({
  barWrap: {
    width: '100%' as const,
    backgroundColor: Palette.bgSurface,
    zIndex: 10,
  },
  barWrapPreview: {
    backgroundColor: Palette.bgPage,
    alignItems: 'center' as const,
  },
  bar: {
    width: '100%' as const,
    flexDirection: 'row' as const,
    backgroundColor: Palette.bgSurface,
    borderTopWidth: 0.8,
    borderTopColor: Palette.borderDefault,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  barPreview: {
    maxWidth: 600,
  },
  item: {
    flex: 1,
    height: 54,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 3,
  },
  itemPressed: { opacity: 0.72 },
  indicator: {
    position: 'absolute' as const,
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
    position: 'absolute' as const,
    top: -22,
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 2.4,
    borderColor: isDark ? Palette.bgPage : Palette.borderStrong,
    backgroundColor: Palette.bgAccent,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  scanPressed: { opacity: 0.88 },
  scanIcon: { width: 30, height: 30 },
  homeIndicator: {
    position: 'absolute' as const,
    width: 134,
    height: 5,
    borderRadius: 3,
    bottom: 8,
    alignSelf: 'center' as const,
    left: '50%' as const,
    marginLeft: -67,
    backgroundColor: Palette.textPrimary,
  },
});
