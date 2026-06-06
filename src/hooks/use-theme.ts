import React from 'react';
import { Theme, DEFAULT_ACCENT } from '@/constants/theme';

export const ThemeContext = React.createContext<Theme>({
  accent: DEFAULT_ACCENT,
  colorScheme: 'dark',
  useSystemAccent: true,
  cardStyle: 'filled',
  density: 'comfortable',
});

export function useTheme(): Theme {
  return React.useContext(ThemeContext);
}
