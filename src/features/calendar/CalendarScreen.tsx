import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { DayDetailSheet } from './DayDetailSheet';
import { DAY_DATA, CALENDAR_TODAY } from '@/data/mock-data';
import { C, cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAYS_IN_MONTH = 30;

export function CalendarScreen() {
  const theme = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const CELL_SIZE = Math.floor((screenWidth - 32 - 6 * 7) / 7);
  const [daySheet, setDaySheet] = useState<{ day: number; avg: number } | null>(null);

  function getDayStyle(d: number) {
    if (d > CALENDAR_TODAY) return { bg: 'transparent', fg: C.onFaint, future: true };
    const avg = DAY_DATA[d];
    if (avg === undefined) return { bg: C.surfaceLow, fg: C.onVar, future: false };
    if (avg > 3) return { bg: C.greenDim, fg: '#6fe0b6', dot: C.green, future: false };
    return { bg: C.redDim, fg: '#f0908f', dot: C.red, future: false };
  }

  return (
    <View style={styles.container}>
      <Header title="Calendar" subtitle="June 2026"
        action={
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Pressable style={styles.iconBtn}><Icon name="chevL" size={22} color={C.onVar} /></Pressable>
            <Pressable style={styles.iconBtn}><Icon name="chevR" size={22} color={C.onVar} /></Pressable>
          </View>
        } />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        <View style={[cardStyle(theme), styles.summary]}>
          <SummaryStat dot={C.green} value="18" label="Productive" />
          <View style={styles.divider} />
          <SummaryStat dot={C.red} value="5" label="Low" />
          <View style={styles.divider} />
          <SummaryStat icon="flame" value="6" label="Streak" accent={theme.accent} />
        </View>

        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={[styles.weekDay, { width: CELL_SIZE }]}>{w}</Text>
          ))}
        </View>

        <View style={styles.grid}>
          {Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1).map((d) => {
            const s = getDayStyle(d);
            const isToday = d === CALENDAR_TODAY;
            const hasData = DAY_DATA[d] !== undefined && d <= CALENDAR_TODAY;
            return (
              <Pressable key={d} onPress={() => hasData && setDaySheet({ day: d, avg: DAY_DATA[d]! })}
                style={[styles.dayCell, {
                  width: CELL_SIZE,
                  height: CELL_SIZE,
                  backgroundColor: isToday ? theme.accent : s.bg,
                  opacity: s.future ? 0.4 : 1,
                  ...(isToday ? { elevation: 4 } : {}),
                }]}>
                <Text style={[styles.dayNum, { color: isToday ? '#fff' : s.fg, fontWeight: isToday ? '800' : '600' }]}>
                  {d}
                </Text>
                {(s as any).dot && !isToday && (
                  <View style={[styles.dot, { backgroundColor: (s as any).dot }]} />
                )}
                {isToday && <View style={[styles.dot, { backgroundColor: '#fff' }]} />}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.legend}>
          <LegendItem sw={C.greenDim} fg="#6fe0b6" label="Productive" />
          <LegendItem sw={C.redDim} fg="#f0908f" label="Low" />
          <LegendItem sw={C.surfaceLow} fg={C.onVar} label="No data" />
        </View>
      </ScrollView>

      <DayDetailSheet
        open={!!daySheet}
        onClose={() => setDaySheet(null)}
        day={daySheet?.day ?? null}
        avg={daySheet?.avg ?? null}
      />
    </View>
  );
}

function SummaryStat({ dot, icon, value, label, accent }: any) {
  return (
    <View style={styles.statCol}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        {dot && <View style={[styles.statDot, { backgroundColor: dot }]} />}
        {icon && <Icon name={icon} size={15} color={accent} />}
        <Text style={styles.statVal}>{value}</Text>
      </View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function LegendItem({ sw, fg, label }: { sw: string; fg: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={[styles.legendSw, { backgroundColor: sw, borderColor: fg + '44' }]} />
      <Text style={{ fontSize: 12, color: C.onVar }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  summary: { padding: 13, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  divider: { width: 1, backgroundColor: C.outlineDim, marginVertical: 2 },
  statCol: { flex: 1, alignItems: 'center', gap: 3 },
  statDot: { width: 9, height: 9, borderRadius: 999 },
  statVal: { fontSize: 19, fontWeight: '800', color: C.onSurface },
  statLabel: { fontSize: 11.5, color: C.onVar, fontWeight: '600' },
  weekHeader: { flexDirection: 'row', gap: 7, marginBottom: 8 },
  weekDay: { textAlign: 'center', fontSize: 11.5, fontWeight: '700', color: C.onFaint },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 20 },
  dayCell: { borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3 },
  dayNum: { fontSize: 14 },
  dot: { width: 5, height: 5, borderRadius: 999 },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center', flexWrap: 'wrap' },
  legendSw: { width: 14, height: 14, borderRadius: 5, borderWidth: 1 },
});
