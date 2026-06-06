import { ViewStyle } from 'react-native';

export const C = {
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
} as const;

export const ACCENTS = ['#1A56DB', '#6D5BD0', '#0E8A8A', '#C2255C'] as const;
export const DEFAULT_ACCENT = '#1A56DB';

export type CardStyle = 'filled' | 'outlined' | 'elevated';
export type Density = 'comfortable' | 'compact';

export type ColorScheme = 'dark' | 'light' | 'system' | 'black';

export interface Theme {
  accent: string;
  colorScheme: ColorScheme;
  useSystemAccent: boolean;
  cardStyle: CardStyle;
  density: Density;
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
    return { ...base, backgroundColor: 'transparent', borderWidth: 1, borderColor: C.outline };
  if (theme.cardStyle === 'elevated')
    return { ...base, backgroundColor: C.surfaceLow, elevation: 4,
      shadowColor: '#000', shadowOpacity: 0.45, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 };
  return { ...base, backgroundColor: C.surfaceCon };
}

export const Spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32,
} as const;

export const BottomTabInset = 80;
