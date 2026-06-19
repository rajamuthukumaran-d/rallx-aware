// src/features/home/FilterPanel.tsx
import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Toggle } from '@/components/Toggle';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';
import { HourRangeSlider, formatHour } from '@/components/HourRangeSlider';

interface FilterPanelProps {
  open: boolean;
  startHour: number;
  endHour: number;
  showEmpty: boolean;
  onHourRangeChange: (start: number, end: number) => void;
  onShowEmptyChange: (v: boolean) => void;
}

export function FilterPanel({
  open,
  startHour,
  endHour,
  showEmpty,
  onHourRangeChange,
  onShowEmptyChange,
}: FilterPanelProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const [contentHeight, setContentHeight] = useState(0);
  const heightSv = useSharedValue(0);

  useEffect(() => {
    if (contentHeight === 0) return;
    heightSv.value = withTiming(open ? contentHeight : 0, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contentHeight]);

  const containerStyle = useAnimatedStyle(() => ({
    height: heightSv.value,
  }));

  return (
    <Animated.View style={[styles.outer, containerStyle]}>
      <View
        style={styles.inner}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0) setContentHeight(h);
        }}
      >

        {/* Hour range section — dimmed when showEmpty is off */}
        <View
          style={{ opacity: showEmpty ? 1 : 0.35 }}
          pointerEvents={showEmpty ? 'auto' : 'none'}
        >
          <View style={styles.labelRow}>
            <Text style={styles.label}>Hour range</Text>
            <Text style={[styles.rangeValue, { color: theme.accent }]}>
              {formatHour(startHour)} – {formatHour(endHour)}
            </Text>
          </View>
          <HourRangeSlider
            startHour={startHour}
            endHour={endHour}
            disabled={!showEmpty}
            onChange={onHourRangeChange}
          />
          <View style={styles.axisRow}>
            {['12 AM', '6 AM', '12 PM', '6 PM', '12 AM'].map((lbl, i) => (
              <Text key={`axis-${i}`} style={styles.axisLabel}>{lbl}</Text>
            ))}
          </View>
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: theme.colors.outline }]} />

        {/* Show empty toggle */}
        <View style={styles.toggleRow}>
          <Text style={styles.label}>Show empty slots</Text>
          <Toggle
            on={showEmpty}
            accent={theme.accent}
            onPress={() => onShowEmptyChange(!showEmpty)}
          />
        </View>

      </View>
    </Animated.View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  outer: {
    marginHorizontal: 16,
    marginBottom: 4,
    overflow: 'hidden',
  },
  inner: {
    backgroundColor: C.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.outline,
    padding: 14,
    gap: 10,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: C.onSurface,
  },
  rangeValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  axisLabel: {
    fontSize: 10,
    color: C.onFaint,
  },
  divider: {
    height: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
