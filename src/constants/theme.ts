/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#FAFAFA',
    background: '#09090B',
    backgroundElement: '#121215',
    backgroundSelected: '#1A1A1F',
    textSecondary: '#A1A1AE',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export type StatusColorPair = {
  bg: string;
  fg: string;
};

export type AppPalette = {
  bgPage: string;
  bgSurface: string;
  bgSubtle: string;
  bgMap: string;
  bgRowFlagged: string;
  bgAccent: string;
  bgInverse: string;
  bgPrimaryButton: string;
  bgDangerSolid: string;
  bgCamera: string;
  borderDefault: string;
  borderSubtle: string;
  borderInput: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;
  textAccent: string;
  textOnAccent: string;
  textOnInverse: string;
  textOnPrimaryButton: string;
  textOnDanger: string;
  textOnAccentMuted: string;
  textOnInverseMuted: string;
  textInverseMuted: string;
  textSuccessDetail: string;
  dangerOverlay: string;
  buttonBevel: string;
  backdrop: string;
  status: {
    info: StatusColorPair;
    success: StatusColorPair;
    warning: StatusColorPair;
    neutral: StatusColorPair;
    danger: StatusColorPair;
    inverse: StatusColorPair;
  };
};

// TrendyPass design tokens (Figma: TrendyPass – Gate Officer Mobile UI).
export const LightPalette: AppPalette = {
  bgPage: '#f3f1ea',
  bgSurface: '#ffffff',
  bgSubtle: '#eceae3',
  bgMap: '#fbfaf6',
  bgRowFlagged: '#fff7f6',
  bgAccent: '#ffc629',
  bgInverse: '#101317',
  bgPrimaryButton: '#101317',
  bgDangerSolid: '#d2281e',
  bgCamera: '#0b0d10',
  borderDefault: '#d9d5cb',
  borderSubtle: '#e2ded4',
  borderInput: '#2b3038',
  borderStrong: '#101317',
  textPrimary: '#101317',
  textSecondary: '#2b3038',
  textMuted: '#575e6b',
  textSubtle: '#58606E',
  textAccent: '#ffc629',
  textOnAccent: '#101317',
  textOnInverse: '#ffffff',
  textOnPrimaryButton: '#ffffff',
  textOnDanger: '#ffffff',
  textOnAccentMuted: '#3a2e00',
  textOnInverseMuted: '#b8bcc4',
  textInverseMuted: '#b8bcc4',
  textSuccessDetail: '#245c3c',
  dangerOverlay: 'rgba(0, 0, 0, 0.18)',
  buttonBevel: 'rgba(0, 0, 0, 0.15)',
  backdrop: 'rgba(16, 19, 23, 0.45)',
  status: {
    info: { bg: '#e3ecfd', fg: '#1d5fe0' },
    success: { bg: '#ddf3e6', fg: '#0c6234' },
    warning: { bg: '#fdefd9', fg: '#9a4e00' },
    neutral: { bg: '#eceae3', fg: '#2b3038' },
    danger: { bg: '#fde4e1', fg: '#be1e15' },
    inverse: { bg: '#101317', fg: '#ffffff' },
  },
};

export const DarkPalette: AppPalette = {
  bgPage: '#09090B',
  bgSurface: '#121215',
  bgSubtle: '#1A1A1F',
  bgMap: '#0F0F12',
  bgRowFlagged: '#261114',
  bgAccent: '#ffc629',
  bgInverse: '#1F1F25',
  bgPrimaryButton: '#FAFAFA',
  bgDangerSolid: '#B91C1C',
  bgCamera: '#050507',
  borderDefault: '#27272E',
  borderSubtle: '#1E1E24',
  borderInput: '#52525E',
  borderStrong: '#E4E4E7',
  textPrimary: '#FAFAFA',
  textSecondary: '#D4D4D8',
  textMuted: '#A1A1AE',
  textSubtle: '#9494A1',
  textAccent: '#ffc629',
  textOnAccent: '#09090B',
  textOnInverse: '#FAFAFA',
  textOnPrimaryButton: '#09090B',
  textOnDanger: '#FFFFFF',
  textOnAccentMuted: '#3A2E00',
  textOnInverseMuted: '#A1A1AA',
  textInverseMuted: '#A1A1AA',
  textSuccessDetail: '#86EFAC',
  dangerOverlay: 'rgba(9, 9, 11, 0.34)',
  buttonBevel: 'rgba(0, 0, 0, 0.36)',
  backdrop: 'rgba(5, 5, 7, 0.78)',
  status: {
    info: { bg: '#111E38', fg: '#60A5FA' },
    success: { bg: '#0D261A', fg: '#4ADE80' },
    warning: { bg: '#2B1D07', fg: '#FBBF24' },
    neutral: { bg: '#2A2A33', fg: '#D4D4D8' },
    danger: { bg: '#2F1215', fg: '#FF6B6B' },
    inverse: { bg: '#24242B', fg: '#FAFAFA' },
  },
};

export function getPalette(scheme: 'light' | 'dark'): AppPalette {
  return scheme === 'dark' ? DarkPalette : LightPalette;
}

// Default static alias preserved for backward compatibility.
export const Palette = LightPalette;

// Family names match the keys loaded with useFonts in src/app/_layout.tsx.
export const FontFamily = {
  body: 'Barlow_700Bold',
  bodyRegular: 'Barlow_400Regular',
  bodySemiBold: 'Barlow_600SemiBold',
  display: 'BarlowCondensed_800ExtraBold',
  mono: 'JetBrainsMono_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
