import { PieChart } from 'react-native-gifted-charts';
import { useTheme } from '@/hooks/use-theme';
import type { Category } from '@/db/schema';

type CatMap = Record<string, Category>;

interface DonutProps {
  data: { cat: string; hours: number }[];
  cats?: CatMap;
  size?: number;
  thickness?: number;
}

export function Donut({ data, cats = {}, size = 168, thickness = 30 }: DonutProps) {
  const theme = useTheme();
  const total = data.reduce((s, d) => s + d.hours, 0);
  const radius = size / 2;
  const innerRadius = radius - thickness;

  const cardBg =
    theme.cardStyle === 'elevated' ? theme.colors.surfaceLow
    : theme.cardStyle === 'outlined' ? theme.colors.bg
    : theme.colors.surfaceCon;

  const pieData = total === 0
    ? [{ value: 1, color: '#333' }]
    : data.map(d => ({ value: d.hours, color: cats[d.cat]?.color ?? '#666' }));

  return (
    <PieChart
      data={pieData}
      donut
      radius={radius}
      innerRadius={innerRadius}
      strokeWidth={0}
      initialAngle={-Math.PI / 2}
      backgroundColor="transparent"
      innerCircleColor={cardBg}
    />
  );
}
