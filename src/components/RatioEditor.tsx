import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
/* eslint-disable react-hooks/refs */
import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { Activity } from '@/data/mock-data';
import type { Category } from '@/db/schema';

type CatMap = Record<string, Category>;
const MIN = 0.06;

interface RatioEditorProps {
  acts: Activity[];
  cats?: CatMap;
  onChange: (acts: Activity[]) => void;
}

export function RatioEditor({ acts, cats = {}, onChange }: RatioEditorProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [width, setWidth] = useState(300);
  const containerRef = useRef<View>(null);
  const containerPageX = useRef(0);
  const activeIndex = useRef(-1);
  const actsRef = useRef(acts);
  useEffect(() => { actsRef.current = acts; });
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onBegin((e) => {
      const relX = (e.absoluteX - containerPageX.current) / width;
      let cum = 0;
      for (let i = 0; i < actsRef.current.length - 1; i++) {
        cum += actsRef.current[i].ratio;
        if (Math.abs(relX - cum) < 0.1) { activeIndex.current = i; return; }
      }
      activeIndex.current = -1;
    })
    .onUpdate((e) => {
      const i = activeIndex.current;
      if (i === -1) return;
      const current = actsRef.current;
      const p = Math.min(1, Math.max(0, (e.absoluteX - containerPageX.current) / width));
      let leftCum = 0;
      for (let k = 0; k < i; k++) leftCum += current[k].ratio;
      const pairSum = current[i].ratio + current[i + 1].ratio;
      const rightCum = leftCum + pairSum;
      const np = Math.min(rightCum - MIN, Math.max(leftCum + MIN, p));
      onChangeRef.current(current.map((a, idx) =>
        idx === i ? { ...a, ratio: np - leftCum }
        : idx === i + 1 ? { ...a, ratio: rightCum - np }
        : a
      ));
    })
    .onFinalize(() => { activeIndex.current = -1; });

  const dividerPositions: number[] = [];
  let cumRatio = 0;
  for (let i = 0; i < acts.length - 1; i++) {
    cumRatio += acts[i].ratio;
    dividerPositions.push(cumRatio);
  }

  return (
    <View
      ref={containerRef}
      collapsable={false}
      style={styles.container}
      onLayout={(e) => {
        setWidth(e.nativeEvent.layout.width);
        containerRef.current?.measure((_x, _y, _w, _h, pageX) => {
          containerPageX.current = pageX;
        });
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            {acts.map((a, i) => {
              const c = cats[a.cat];
              return (
                <View key={i} style={[styles.segment, {
                  flex: a.ratio, backgroundColor: c ? c.color : theme.colors.outline,
                  borderTopLeftRadius: i === 0 ? 12 : 0,
                  borderBottomLeftRadius: i === 0 ? 12 : 0,
                  borderTopRightRadius: i === acts.length - 1 ? 12 : 0,
                  borderBottomRightRadius: i === acts.length - 1 ? 12 : 0,
                }]}>
                  {a.ratio >= 0.13 && (
                    <Text style={styles.segLabel}>
                      {c ? c.icon : ''} {Math.round(a.ratio * 100)}%
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          {dividerPositions.map((pos, i) => (
            <View key={i} style={[styles.divider, { left: pos * width - 11 }]}>
              <View style={styles.dividerBar} />
            </View>
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { height: 40, borderRadius: 12, overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  segLabel: { fontSize: 12, fontWeight: '800', color: '#0b0c0f' },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 22, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dividerBar: { width: 4, height: 22, backgroundColor: '#fff', borderRadius: 999 },
});
