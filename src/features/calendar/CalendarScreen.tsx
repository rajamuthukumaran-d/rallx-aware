import React, { useState, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { DayDetailSheet } from './DayDetailSheet';
import { DatePickerSheet } from '@/features/home/DatePickerSheet';
import { useCalendarData } from '@/hooks/use-calendar';
import { cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { type EntryWithActivities } from '@/db/entryRepository';
import { localDateISO } from '@/utils/slotUtils';
import { usePreference } from '@/hooks/use-preference';
import { type WeekStart } from '@/features/settings/WeekStartSheet';


const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export function CalendarScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const CELL_SIZE = Math.floor((screenWidth - 32 - 6 * 7) / 7);

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1; // 1-12

  const { prefs } = usePreference(['theme_weekStart']);
  const weekStartsOn = (prefs['theme_weekStart'] as WeekStart) || 'Monday';

  const WEEKDAYS = weekStartsOn === 'Monday'
    ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
    : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const firstDay = new Date(year, month - 1, 1).getDay();
  const startOffset = weekStartsOn === 'Monday' ? (firstDay + 6) % 7 : firstDay;

  const { dayData, entriesByDay } = useCalendarData(year, month);

  const [daySheet, setDaySheet] = useState<{ day: number; avg: number; entries: EntryWithActivities[] } | null>(null);

  const daysInMonth = getDaysInMonth(year, month);
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const todayDate = now.getDate();

  const prevMonth = () => setCurrentDate(new Date(year, month - 2, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month, 1));

  const summary = useMemo(() => {
    let prod = 0;
    let low = 0;
    let streak = 0;
    let currentStreak = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const avg = dayData[d];
      if (avg !== undefined) {
        if (avg > 3) prod++;
        else low++;
        currentStreak++;
      } else {
        if (!isCurrentMonth || d <= todayDate) {
          streak = Math.max(streak, currentStreak);
          currentStreak = 0;
        }
      }
    }
    streak = Math.max(streak, currentStreak);
    return { prod, low, streak };
  }, [dayData, daysInMonth, isCurrentMonth, todayDate]);

  function getDayStyle(d: number) {
    if (isCurrentMonth && d > todayDate) return { bg: 'transparent', fg: theme.colors.onFaint, future: true };
    const avg = dayData[d];
    if (avg === undefined) return { bg: theme.colors.surfaceLow, fg: theme.colors.onVar, future: false };
    if (avg > 3) return { bg: theme.colors.greenDim, fg: '#6fe0b6', dot: theme.colors.green, future: false };
    return { bg: theme.colors.redDim, fg: '#f0908f', dot: theme.colors.red, future: false };
  }

  return (
    <View style={styles.container}>
      <Header title="Calendar" subtitle={`${MONTH_NAMES[month - 1]} ${year}`}
        action={
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
            <Pressable style={styles.iconBtn} onPress={prevMonth}><Icon name="chevL" size={22} color={theme.colors.onVar} /></Pressable>
            <Pressable style={styles.iconBtn} onPress={() => setShowDatePicker(true)}><Icon name="cal" size={22} color={theme.colors.onVar} /></Pressable>
            <Pressable style={styles.iconBtn} onPress={nextMonth}><Icon name="chevR" size={22} color={theme.colors.onVar} /></Pressable>
          </View>
        } />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        <View style={[cardStyle(theme), styles.summary]}>
          <SummaryStat dot={theme.colors.green} value={summary.prod.toString()} label="Productive" />
          <View style={styles.divider} />
          <SummaryStat dot={theme.colors.red} value={summary.low.toString()} label="Low" />
          <View style={styles.divider} />
          <SummaryStat icon="flame" value={summary.streak.toString()} label="Streak" accent={theme.accent} />
        </View>

        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w, i) => (
            <Text key={`wh-${i}`} style={[styles.weekDay, { width: CELL_SIZE }]}>{w}</Text>
          ))}
        </View>

        <View style={styles.grid}>
          {Array.from({ length: startOffset }).map((_, i) => (
            <View key={`empty-${i}`} style={{ width: CELL_SIZE, height: CELL_SIZE }} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
            const s = getDayStyle(d);
            const isToday = isCurrentMonth && d === todayDate;
            const hasData = dayData[d] !== undefined;
            return (
              <Pressable key={d} onPress={() => hasData && setDaySheet({ day: d, avg: dayData[d], entries: entriesByDay[d] || [] })}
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
          <LegendItem sw={theme.colors.greenDim} fg="#6fe0b6" label="Productive" />
          <LegendItem sw={theme.colors.redDim} fg="#f0908f" label="Low" />
          <LegendItem sw={theme.colors.surfaceLow} fg={theme.colors.onVar} label="No data" />
        </View>
      </ScrollView>
      <DayDetailSheet
        open={!!daySheet}
        onClose={() => setDaySheet(null)}
        day={daySheet?.day ?? null}
        month={month}
        year={year}
        avg={daySheet?.avg ?? null}
        entries={daySheet?.entries ?? []}
      />
      <DatePickerSheet
        open={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDateISO={localDateISO(currentDate)}
        onSelect={(dateISO) => {
          const parts = dateISO.split('-');
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          const d = parseInt(parts[2], 10);
          setCurrentDate(new Date(y, m - 1, d));
        }}
      />
    </View>
  );
}

function SummaryStat({ dot, icon, value, label, accent }: any) {
  const styles = useStyles(createStyles);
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
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={[styles.legendSw, { backgroundColor: sw, borderColor: fg + '44' }]} />
      <Text style={{ fontSize: 12, color: theme.colors.onVar }}>{label}</Text>
    </View>
  );
}

const createStyles = (C: any) => StyleSheet.create({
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
