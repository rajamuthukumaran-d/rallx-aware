import { ViewStyle } from 'react-native';

export type ThemeColors = {
  bg: string;
  surface: string;
  surfaceLow: string;
  surfaceCon: string;
  surfaceHi: string;
  surfaceHi2: string;
  onSurface: string;
  onVar: string;
  onFaint: string;
  outline: string;
  outlineDim: string;
  green: string;
  greenDim: string;
  red: string;
  redDim: string;
  error: string;
  backdrop: string;
};

export const darkColors: ThemeColors = {
  bg:         '#0e1014',
  surface:    '#15171c',
  surfaceLow: '#191c22',
  surfaceCon: '#1e2128',
  surfaceHi:  '#262a32',
  surfaceHi2: '#2f343d',
  onSurface:  '#e5e6ec',
  onVar:      '#a9adb8',
  onFaint:    '#6c707b',
  outline:    '#383c45',
  outlineDim: '#262a31',
  green:      '#0E9F6E',
  greenDim:   '#123a30',
  red:        '#E02424',
  redDim:     '#3d1a1c',
  error:      '#F45B8B',
  backdrop:   'rgba(0, 0, 0, 0.55)',
};

export const blackColors: ThemeColors = {
  bg:         '#000000',
  surface:    '#0a0a0a',
  surfaceLow: '#121212',
  surfaceCon: '#181818',
  surfaceHi:  '#222222',
  surfaceHi2: '#2a2a2a',
  onSurface:  '#e5e6ec',
  onVar:      '#a9adb8',
  onFaint:    '#6c707b',
  outline:    '#333333',
  outlineDim: '#222222',
  green:      '#0E9F6E',
  greenDim:   '#123a30',
  red:        '#E02424',
  redDim:     '#3d1a1c',
  error:      '#F45B8B',
  backdrop:   'rgba(50, 50, 50, 0.5)',
};

export const lightColors: ThemeColors = {
  bg:         '#f8f9fa',
  surface:    '#ffffff',
  surfaceLow: '#f1f3f5',
  surfaceCon: '#e9ecef',
  surfaceHi:  '#dee2e6',
  surfaceHi2: '#ced4da',
  onSurface:  '#212529',
  onVar:      '#495057',
  onFaint:    '#868e96',
  outline:    '#dee2e6',
  outlineDim: '#e9ecef',
  green:      '#0f766e',
  greenDim:   '#ccfbf1',
  red:        '#b91c1c',
  redDim:     '#fee2e2',
  error:      '#e11d48',
  backdrop:   'rgba(0, 0, 0, 0.55)',
};

export const ACCENTS = ['#1A56DB', '#6D5BD0', '#0E8A8A', '#C2255C'] as const;
export const ACCENT_NAMES: Record<string, string> = {
  '#1A56DB': 'Blue',
  '#6D5BD0': 'Purple',
  '#0E8A8A': 'Teal',
  '#C2255C': 'Pink',
};
export const DEFAULT_ACCENT = '#1A56DB';

export type CardStyle = 'filled' | 'outlined' | 'elevated';
export type Density = 'comfortable' | 'compact';

export type ColorScheme = 'dark' | 'light' | 'system' | 'black';

export interface Theme {
  accent: string;
  accentBg: string;
  accentFaint: string;
  colorScheme: ColorScheme;
  useSystemAccent: boolean;
  cardStyle: CardStyle;
  density: Density;
  colors: ThemeColors;
}

export interface DensityMetrics {
  pad: number;
  gap: number;
  noteFontSize: number;
  radius: number;
  rowGap: number;
}

export function dm(density: Density): DensityMetrics {
  return density === 'compact'
    ? { pad: 13, gap: 9, noteFontSize: 13, radius: 16, rowGap: 8 }
    : { pad: 16, gap: 13, noteFontSize: 14, radius: 20, rowGap: 12 };
}

export function cardStyle(theme: Theme): ViewStyle {
  const base: ViewStyle = { borderRadius: dm(theme.density).radius };
  if (theme.cardStyle === 'outlined')
    return { ...base, backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.colors.outline };
  if (theme.cardStyle === 'elevated')
    return { ...base, backgroundColor: theme.colors.surfaceLow, elevation: 4,
      shadowColor: '#000', shadowOpacity: 0.45, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 };
  return { ...base, backgroundColor: theme.colors.surfaceCon };
}

export const Spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32,
} as const;

export const BottomTabInset = 80;
