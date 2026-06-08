import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';

export type IconName =
  | 'home' | 'stats' | 'timer' | 'cal' | 'settings'
  | 'plus' | 'chevL' | 'chevR' | 'chevU' | 'chevD'
  | 'edit' | 'pause' | 'play' | 'restart' | 'stop'
  | 'close' | 'check' | 'up' | 'flame' | 'trash'
  | 'eye' | 'eyeOff'
  | 'grid' | 'list'
  | 'filter';

const PATHS: Record<IconName, string> = {
  home:     'M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10',
  stats:    'M4 20V10M10 20V4M16 20v-7M22 20H2',
  timer:    'M12 13v-4M9 2h6M19 6l-1.5 1.5',
  cal:      'M3 9h18M7 3v3M17 3v3M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  settings: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  plus:     'M12 5v14M5 12h14',
  chevL:    'M15 6l-6 6 6 6',
  chevR:    'M9 6l6 6-6 6',
  chevU:    'M6 15l6-6 6 6',
  chevD:    'M6 9l6 6 6-6',
  edit:     'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z',
  pause:    'M8 5v14M16 5v14',
  play:     'M7 4l13 8-13 8V4Z',
  restart:  'M3 12a9 9 0 1 0 3-6.7M3 4v4h4',
  stop:     'M6 6h12v12H6z',
  close:    'M6 6l12 12M18 6 6 18',
  check:    'M5 12l5 5 9-11',
  up:       'M12 19V5M5 12l7-7 7 7',
  flame:    'M12 3c1 3-2 4-2 7a2 2 0 0 0 4 0c2 2 3 4 3 6a5 5 0 0 1-10 0c0-4 5-5 5-13Z',
  trash:    'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  eye:      'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff:   'M9.88 9.88a3 3 0 1 0 4.24 4.24M6.5 6.5A9.87 9.87 0 0 0 1 12s4 8 11 8a9.77 9.77 0 0 0 4.5-1M10.07 4.11A9.87 9.87 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22',
  grid:     'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:     'M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01',
  filter:   'M22 3H2l8 9.46V19l4 2V12.46L22 3Z',
};

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 24, color = '#e5e6ec', strokeWidth = 2, style }: IconProps) {
  const path = PATHS[name];
  const filled = name === 'play' || name === 'stop';
  const hasRing = name === 'timer';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      {hasRing && (
        <Circle cx={12} cy={14} r={8} fill="none" stroke={color}
          strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      )}
      <Path
        d={path}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
