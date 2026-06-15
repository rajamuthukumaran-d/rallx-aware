import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
/* eslint-disable react-hooks/refs */
import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';

interface RatingSliderProps { value: number; onChange: (v: number) => void; accent: string; }

export function RatingSlider({ value, onChange, accent }: RatingSliderProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [width, setWidth] = useState(300);
  const containerPageX = useRef(0);
  const containerRef = useRef<View>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onBegin((e) => {
      containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
        containerPageX.current = pageX;
      });
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      onChangeRef.current(Math.round(p * 4) + 1);
    })
    .onUpdate((e) => {
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      onChangeRef.current(Math.round(p * 4) + 1);
    });

  const pct = (value - 1) / 4;

  return (
    <View ref={containerRef} collapsable={false} style={styles.container}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
          containerPageX.current = pageX;
        });
      }}>
      <GestureDetector gesture={pan}>
        <View style={styles.touch}>
          <View style={styles.track} />
          <View style={[styles.fill, { width: `${pct * 100}%` as any, backgroundColor: accent }]} />
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={[styles.tick, {
              left: `${(n - 1) / 4 * 100}%` as any,
              backgroundColor: n <= value ? '#0b0c0f' : theme.colors.onFaint,
            }]} />
          ))}
          <View style={[styles.thumb, {
            left: `${pct * 100}%` as any,
            backgroundColor: accent,
            borderColor: '#0e1014',
          }]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { marginTop: 8 },
  touch: { height: 40, justifyContent: 'center', position: 'relative' },
  track: { position: 'absolute', top: '50%', left: 0, right: 0, height: 6,
    marginTop: -3, backgroundColor: C.surfaceHi, borderRadius: 999 },
  fill: { position: 'absolute', top: '50%', left: 0, height: 6,
    marginTop: -3, borderRadius: 999 },
  tick: { position: 'absolute', width: 5, height: 5, borderRadius: 999,
    top: '50%', marginTop: -2.5, marginLeft: -2.5 },
  thumb: { position: 'absolute', width: 26, height: 26, borderRadius: 999,
    top: '50%', marginTop: -13, marginLeft: -13, borderWidth: 3,
    shadowColor: '#000', shadowOpacity: 0.4, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
});
