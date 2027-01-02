import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { AppOpeningView } from '@/components/app-opening-splash';
import { useTheme } from '@/contexts/theme-context';

export default function AppOpeningScreen() {
  const { statusBarStyle } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={statusBarStyle} />
      <AppOpeningView preview />
    </View>
  );
}
