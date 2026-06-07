import React, { useMemo } from 'react';
import { Theme, DEFAULT_ACCENT, darkColors, ThemeColors } from '@/constants/theme';

export const ThemeContext = React.createContext<Theme>({
  accent: DEFAULT_ACCENT,
  accentBg: DEFAULT_ACCENT + '33',
  accentFaint: DEFAULT_ACCENT + '20',
  colorScheme: 'dark',
  useSystemAccent: true,
  colors: darkColors,
  cardStyle: 'filled',
  density: 'comfortable',
});

export function useTheme(): Theme {
  return React.useContext(ThemeContext);
}

export function useStyles<T extends Record<string, object>>(
  factory: (C: ThemeColors, theme: Theme) => T
): T {
  const theme = useTheme();
  return useMemo(() => factory(theme.colors, theme), [theme, factory]);
}
