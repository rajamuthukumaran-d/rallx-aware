import React from 'react';
import Svg, { Circle } from 'react-native-svg';
import type { Category } from '@/db/schema';

type CatMap = Record<string, Category>;

interface DonutProps {
  data: { cat: string; hours: number }[];
  cats?: CatMap;
  size?: number;
  thickness?: number;
}

export function Donut({ data, cats = {}, size = 168, thickness = 30 }: DonutProps) {
  const total = data.reduce((s, d) => s + d.hours, 0);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;

  if (total === 0) {
    return (
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#333" strokeWidth={thickness} />
      </Svg>
    );
  }

  const offsets: number[] = [];
  let cum = 0;
  for (const d of data) {
    offsets.push(cum);
    cum += d.hours / total;
  }

  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      {data.map((d, i) => {
        const frac = d.hours / total;
        return (
          <Circle key={i} cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={cats[d.cat]?.color ?? '#666'}
            strokeWidth={thickness}
            strokeDasharray={`${circ * frac} ${circ * (1 - frac)}`}
            strokeDashoffset={-(circ * offsets[i])} />
        );
      })}
    </Svg>
  );
}
