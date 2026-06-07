import { useTheme } from "@/hooks/use-theme";
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface ProgressRingProps {
  progress: number;
  accent: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}

export function ProgressRing({ progress, accent, size = 252, stroke = 15, children }: ProgressRingProps) {
  const theme = useTheme();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.min(1, Math.max(0, progress)));
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={theme.colors.surfaceHi} strokeWidth={stroke} />
        <Circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={accent} strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset} />
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
