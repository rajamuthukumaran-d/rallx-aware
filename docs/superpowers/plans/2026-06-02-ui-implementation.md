# Rallx Aware UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement all 5 screens + 5 bottom sheets matching the Claude Design prototype, with mock data and no persistence layer.

**Architecture:** Feature-folder structure under `src/features/`; shared components in `src/components/`; NativeWind v4 for styling; `react-native-svg` for icons/charts; `react-native-reanimated` (already installed, v4.3.1) for Sheet animation; `react-native-gesture-handler` (already installed, v2.31.1) for drag interactions.

**Tech Stack:** Expo SDK 56 · Expo Router (Tabs with custom tabBar) · NativeWind v4 · react-native-svg · @expo-google-fonts/inter · Reanimated v4 · GestureHandler v2

**No test suite exists** — verification is via `pnpm run android`. Skip TDD steps; run `pnpm run android` after each major task to catch regressions.

**One commit at the end** — do not commit after individual tasks. Stage files progressively.

---

## File Map

```
Create:
  babel.config.js
  metro.config.js
  tailwind.config.js
  global.css
  nativewind-env.d.ts
  src/constants/theme.ts
  src/hooks/use-theme.ts
  src/data/mock-data.ts
  src/components/Icon.tsx
  src/components/Header.tsx
  src/components/ProdDots.tsx
  src/components/Toggle.tsx
  src/components/Sheet.tsx
  src/components/CategoryChip.tsx
  src/components/RatioBar.tsx
  src/components/RatioEditor.tsx
  src/components/ProgressRing.tsx
  src/components/Donut.tsx
  src/components/ProdSlider.tsx
  src/components/Stepper.tsx
  src/features/home/EntryCard.tsx
  src/features/home/NewEntrySheet.tsx
  src/features/home/HomeScreen.tsx
  src/features/stats/StatsScreen.tsx
  src/features/pomodoro/use-pomodoro.ts
  src/features/pomodoro/PomoSettingsSheet.tsx
  src/features/pomodoro/PomodoroScreen.tsx
  src/features/calendar/DayDetailSheet.tsx
  src/features/calendar/CalendarScreen.tsx
  src/features/settings/CategoryManageSheet.tsx
  src/features/settings/ReminderSheet.tsx
  src/features/settings/SettingsScreen.tsx
  src/app/app-tabs.tsx
  src/app/stats.tsx
  src/app/pomodoro.tsx
  src/app/calendar.tsx
  src/app/settings.tsx

Modify:
  src/app/_layout.tsx
  src/app/index.tsx
```

---

## Task 1 — Install dependencies

**Files:** `package.json` (via pnpm)

- [ ] Run:
```bash
cd /path/to/rallx-aware
pnpm add nativewind tailwindcss react-native-svg @expo-google-fonts/inter victory-native
```

Expected: packages added to `node_modules`, `pnpm-lock.yaml` updated.

---

## Task 2 — NativeWind v4 build config

**Files:** `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `global.css`, `nativewind-env.d.ts`

- [ ] Create `babel.config.js`:
```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    plugins: [
      'nativewind/babel',
      'react-native-reanimated/plugin', // must be last
    ],
  };
};
```

- [ ] Create `metro.config.js`:
```js
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
module.exports = withNativeWind(config, { input: './global.css' });
```

- [ ] Create `tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: '#0e1014',
        surface: '#15171c',
        surfaceLow: '#191c22',
        surfaceCon: '#1e2128',
        surfaceHi: '#262a32',
        surfaceHi2: '#2f343d',
        onSurface: '#e5e6ec',
        onVar: '#a9adb8',
        onFaint: '#6c707b',
        outline: '#383c45',
        outlineDim: '#262a31',
        green: '#0E9F6E',
        greenDim: '#123a30',
        red: '#E02424',
        redDim: '#3d1a1c',
      },
      fontFamily: {
        inter: ['Inter_400Regular', 'system-ui', 'sans-serif'],
        'inter-bold': ['Inter_700Bold', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
```

- [ ] Create `global.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] Create `nativewind-env.d.ts`:
```ts
/// <reference types="nativewind/types" />
```

---

## Task 3 — Theme constants + context

**Files:** `src/constants/theme.ts`, `src/hooks/use-theme.ts`

- [ ] Create `src/constants/theme.ts`:
```ts
import { ViewStyle } from 'react-native';

export const C = {
  bg:         '#0e1014',
  surface:    '#15171c',
  surfaceLow: '#191c22',
  surfaceCon: '#1e2128',
  surfaceHi:  '#262a32',
  surfaceHi2: '#2f343d',
  onSurface:  '#e5e6ec',
  onVar:      '#a9adb8',
  onFaint:    '#6c707b',
  outline:    '#383c45',
  outlineDim: '#262a31',
  green:      '#0E9F6E',
  greenDim:   '#123a30',
  red:        '#E02424',
  redDim:     '#3d1a1c',
} as const;

export const ACCENTS = ['#1A56DB', '#6D5BD0', '#0E8A8A', '#C2255C'] as const;
export const DEFAULT_ACCENT = '#1A56DB';

export type CardStyle = 'filled' | 'outlined' | 'elevated';
export type Density = 'comfortable' | 'compact';

export interface Theme {
  accent: string;
  cardStyle: CardStyle;
  density: Density;
}

export interface DensityMetrics {
  pad: number;
  gap: number;
  noteFontSize: number;
  radius: number;
  rowGap: number;
}

export function dm(density: Density): DensityMetrics {
  return density === 'compact'
    ? { pad: 13, gap: 9, noteFontSize: 13, radius: 16, rowGap: 8 }
    : { pad: 16, gap: 13, noteFontSize: 14, radius: 20, rowGap: 12 };
}

export function cardStyle(theme: Theme): ViewStyle {
  const base: ViewStyle = { borderRadius: dm(theme.density).radius };
  if (theme.cardStyle === 'outlined')
    return { ...base, backgroundColor: 'transparent', borderWidth: 1, borderColor: C.outline };
  if (theme.cardStyle === 'elevated')
    return { ...base, backgroundColor: C.surfaceLow, elevation: 4,
      shadowColor: '#000', shadowOpacity: 0.45, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6 };
  return { ...base, backgroundColor: C.surfaceCon }; // filled
}

export const Spacing = {
  xs: 4, sm: 8, md: 16, lg: 24, xl: 32,
} as const;

export const BottomTabInset = 80; // Android
```

- [ ] Create `src/hooks/use-theme.ts`:
```ts
import React from 'react';
import { Theme, DEFAULT_ACCENT } from '@/constants/theme';

export const ThemeContext = React.createContext<Theme>({
  accent: DEFAULT_ACCENT,
  cardStyle: 'filled',
  density: 'comfortable',
});

export function useTheme(): Theme {
  return React.useContext(ThemeContext);
}
```

---

## Task 4 — Mock data

**Files:** `src/data/mock-data.ts`

- [ ] Create `src/data/mock-data.ts`:
```ts
export interface Category {
  id: string;
  emoji: string;
  label: string;
  color: string;
}

export interface Activity {
  cat: string;
  ratio: number;
}

export interface Entry {
  start: string;
  end: string;
  ampm: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export interface DayEntry {
  slot: string;
  prod: number;
  note: string;
  acts: Activity[];
}

export const CATEGORIES: Category[] = [
  { id: 'deep',   emoji: '💻', label: 'Deep Work',     color: '#5B8DEF' },
  { id: 'meet',   emoji: '🧑‍🤝‍🧑', label: 'Meetings',      color: '#C77DFF' },
  { id: 'email',  emoji: '📧', label: 'Email & Admin', color: '#F2A65A' },
  { id: 'review', emoji: '🔍', label: 'Code Review',   color: '#3DD6C4' },
  { id: 'learn',  emoji: '📚', label: 'Learning',      color: '#F45B8B' },
  { id: 'break',  emoji: '☕', label: 'Break',          color: '#9AA0AA' },
];

export const CAT_PALETTE = [
  '#5B8DEF','#C77DFF','#F2A65A','#3DD6C4','#F45B8B','#E8B84B','#7C9EFF','#52C77A','#FF8A65',
];

export function getCatMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.id, c]));
}

export const TODAY_ENTRIES: Entry[] = [
  { start: '8:00', end: '9:00',  ampm: 'AM', prod: 2, note: 'Coffee + inbox triage. Slow start, planned the day.',
    acts: [{ cat: 'break', ratio: 1 }] },
  { start: '9:00', end: '10:00', ampm: 'AM', prod: 5, note: 'Auth refactor — ripped out the legacy session layer. Pure flow.',
    acts: [{ cat: 'deep', ratio: 1 }] },
  { start: '10:00', end: '11:00', ampm: 'AM', prod: 4, note: 'Token middleware, then reviewed two PRs that were blocking the team.',
    acts: [{ cat: 'deep', ratio: 0.65 }, { cat: 'review', ratio: 0.35 }] },
  { start: '11:00', end: '12:00', ampm: 'PM', prod: 3, note: 'Sprint planning, with a chunk of follow-up emails after.',
    acts: [{ cat: 'meet', ratio: 0.7 }, { cat: 'email', ratio: 0.3 }] },
  { start: '12:00', end: '1:00', ampm: 'PM', prod: 1, note: 'Lunch + a walk around the block.',
    acts: [{ cat: 'break', ratio: 1 }] },
  { start: '1:00', end: '2:00',  ampm: 'PM', prod: 2, note: 'Cleared the inbox, filed the expense report.',
    acts: [{ cat: 'email', ratio: 1 }] },
  { start: '2:00', end: '3:00',  ampm: 'PM', prod: 5, note: 'Dashboard skeleton + live data binding, broke for a design sync.',
    acts: [{ cat: 'deep', ratio: 0.55 }, { cat: 'meet', ratio: 0.25 }, { cat: 'learn', ratio: 0.2 }] },
];

export const WEEK_STATS: { cat: string; hours: number; avg: number }[] = [
  { cat: 'deep',   hours: 18.5, avg: 4.4 },
  { cat: 'meet',   hours: 7.0,  avg: 3.1 },
  { cat: 'email',  hours: 5.5,  avg: 2.6 },
  { cat: 'review', hours: 4.5,  avg: 3.9 },
  { cat: 'learn',  hours: 3.0,  avg: 4.1 },
  { cat: 'break',  hours: 6.5,  avg: 2.2 },
];

// June 2026 — day → avg productivity
export const DAY_DATA: Record<number, number> = {
  2: 4.2, 3: 3.8, 4: 2.4, 5: 4.6, 8: 4.1, 9: 3.6, 10: 2.1, 11: 4.4, 12: 3.9,
  15: 4.7, 16: 2.6, 17: 4.0, 18: 3.5, 19: 2.3, 22: 4.5, 23: 3.7, 24: 4.2,
  25: 2.2, 26: 3.9, 29: 4.3, 30: 3.6,
};

export const CALENDAR_TODAY = 2; // June 2, 2026 = today per currentDate context

export const DAY_ENTRIES: DayEntry[] = [
  { slot: '9:00–10:30 AM', prod: 5, note: 'Feature work — checkout flow.',
    acts: [{ cat: 'deep', ratio: 1 }] },
  { slot: '10:30–12:00 PM', prod: 3, note: 'Standup, then design sync.',
    acts: [{ cat: 'meet', ratio: 0.6 }, { cat: 'deep', ratio: 0.4 }] },
  { slot: '1:30–3:00 PM', prod: 4, note: 'Reviewed 3 PRs, paired on the tricky one.',
    acts: [{ cat: 'review', ratio: 0.75 }, { cat: 'email', ratio: 0.25 }] },
  { slot: '3:30–5:00 PM', prod: 4, note: 'Bug bash before the release cut.',
    acts: [{ cat: 'deep', ratio: 1 }] },
];
```

---

## Task 5 — Icon component

**Files:** `src/components/Icon.tsx`

- [ ] Create `src/components/Icon.tsx`:
```tsx
import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

export type IconName =
  | 'home' | 'stats' | 'timer' | 'cal' | 'settings'
  | 'plus' | 'chevL' | 'chevR' | 'chevU' | 'chevD'
  | 'edit' | 'pause' | 'play' | 'restart' | 'stop'
  | 'close' | 'check' | 'up' | 'flame';

const PATHS: Record<IconName, string> = {
  home:     'M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10',
  stats:    'M4 20V10M10 20V4M16 20v-7M22 20H2',
  timer:    'M12 13v-4M9 2h6M19 6l-1.5 1.5',
  cal:      'M3 9h18M7 3v3M17 3v3M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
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
};

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  const path = PATHS[name];
  const filled = name === 'play' || name === 'stop';
  const hasRing = name === 'timer';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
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
```

---

## Task 6 — Header, ProdDots, Toggle

**Files:** `src/components/Header.tsx`, `src/components/ProdDots.tsx`, `src/components/Toggle.tsx`

- [ ] Create `src/components/Header.tsx`:
```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { C } from '@/constants/theme';

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function Header({ title, subtitle, action }: HeaderProps) {
  return (
    <View style={styles.row}>
      <View>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 8,
  },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: C.onSurface },
  subtitle: { fontSize: 12.5, color: C.onVar, fontWeight: '500', marginTop: 1 },
});
```

- [ ] Create `src/components/ProdDots.tsx`:
```tsx
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { C } from '@/constants/theme';

interface ProdDotsProps { value: number; accent: string; size?: number; }

export function ProdDots({ value, accent, size = 8 }: ProdDotsProps) {
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.dot, { width: size, height: size, borderRadius: size / 2,
          backgroundColor: n <= value ? accent : C.surfaceHi2 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: {},
});
```

- [ ] Create `src/components/Toggle.tsx`:
```tsx
import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { C } from '@/constants/theme';

interface ToggleProps { on: boolean; accent: string; onPress: () => void; }

export function Toggle({ on, accent, onPress }: ToggleProps) {
  const left = useSharedValue(on ? 22 : 3);
  const thumbStyle = useAnimatedStyle(() => ({ left: left.value }));

  React.useEffect(() => {
    left.value = withTiming(on ? 22 : 3, { duration: 180 });
  }, [on]);

  return (
    <Pressable onPress={onPress}
      style={[styles.track, { backgroundColor: on ? accent : C.surfaceHi2 }]}>
      <Animated.View style={[styles.thumb, thumbStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 46, height: 27, borderRadius: 999, position: 'relative' },
  thumb: { position: 'absolute', top: 3, width: 21, height: 21, borderRadius: 999, backgroundColor: '#fff' },
});
```

---

## Task 7 — Sheet (bottom sheet)

**Files:** `src/components/Sheet.tsx`

- [ ] Create `src/components/Sheet.tsx`:
```tsx
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withSpring, withTiming, runOnJS,
} from 'react-native-reanimated';
import { C } from '@/constants/theme';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxH?: number;
}

export function Sheet({ open, onClose, children, maxH = 560 }: SheetProps) {
  const [mounted, setMounted] = useState(open);
  const translateY = useSharedValue(900);
  const opacity = useSharedValue(0);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  useEffect(() => {
    if (open) {
      setMounted(true);
      translateY.value = withSpring(0, { damping: 20, stiffness: 300 });
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      translateY.value = withTiming(900, { duration: 280 });
      opacity.value = withTiming(0, { duration: 250 }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
    }
  }, [open]);

  if (!mounted) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle, styles.backdrop]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View style={[styles.sheet, sheetStyle, { maxHeight: maxH }]}>
        <Pressable onPress={() => { /* absorb touches to prevent backdrop close */ }}>
          <View style={styles.handle} />
          <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: C.surface,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingTop: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.5, shadowRadius: 40, elevation: 24,
  },
  handle: {
    width: 36, height: 4, borderRadius: 999,
    backgroundColor: C.outline, alignSelf: 'center', marginBottom: 6,
  },
});
```

---

## Task 8 — CategoryChip + RatioBar

**Files:** `src/components/CategoryChip.tsx`, `src/components/RatioBar.tsx`

- [ ] Create `src/components/CategoryChip.tsx`:
```tsx
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Category } from '@/data/mock-data';

interface CategoryChipProps {
  catObj: Category;
  size?: 'sm' | 'md';
  selected?: boolean;
  onPress?: () => void;
}

export function CategoryChip({ catObj: c, size = 'md', selected, onPress }: CategoryChipProps) {
  const small = size === 'sm';
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper onPress={onPress}
      style={[styles.chip, {
        paddingVertical: small ? 5 : 7,
        paddingLeft: small ? 8 : 10,
        paddingRight: small ? 10 : 13,
        backgroundColor: selected ? c.color : c.color + '22',
        borderColor: selected ? c.color : c.color + '33',
      }]}>
      <Text style={{ fontSize: small ? 13 : 14 }}>{c.emoji}</Text>
      <Text style={[styles.label, {
        fontSize: small ? 12.5 : 13.5,
        color: selected ? '#0b0c0f' : c.color,
      }]}>
        {c.label}
      </Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 999, borderWidth: 1,
  },
  label: { fontWeight: '600', letterSpacing: 0.1 },
});
```

- [ ] Create `src/components/RatioBar.tsx`:
```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity, getCatMap, CATEGORIES } from '@/data/mock-data';
import { C } from '@/constants/theme';

const CAT = getCatMap(CATEGORIES);

interface RatioBarProps {
  acts: Activity[];
  cats?: ReturnType<typeof getCatMap>;
  height?: number;
  radius?: number;
}

export function RatioBar({ acts, cats = CAT, height = 22, radius = 8 }: RatioBarProps) {
  return (
    <View style={[styles.bar, { height, borderRadius: radius }]}>
      {acts.map((a, i) => {
        const c = cats[a.cat];
        return (
          <View key={i} style={[styles.segment, {
            flex: a.ratio,
            backgroundColor: c ? c.color : C.outline,
            borderTopLeftRadius: i === 0 ? radius : 0,
            borderBottomLeftRadius: i === 0 ? radius : 0,
            borderTopRightRadius: i === acts.length - 1 ? radius : 0,
            borderBottomRightRadius: i === acts.length - 1 ? radius : 0,
          }]}>
            {a.ratio >= 0.14 && (
              <Text style={styles.pct}>{Math.round(a.ratio * 100)}%</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 10.5, fontWeight: '800', color: '#0b0c0f' },
});
```

---

## Task 9 — RatioEditor (draggable)

**Files:** `src/components/RatioEditor.tsx`

- [ ] Create `src/components/RatioEditor.tsx`:
```tsx
import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { Activity, getCatMap, CATEGORIES } from '@/data/mock-data';
import { C } from '@/constants/theme';

const CAT = getCatMap(CATEGORIES);
const MIN = 0.06;

interface RatioEditorProps {
  acts: Activity[];
  cats?: ReturnType<typeof getCatMap>;
  onChange: (acts: Activity[]) => void;
}

export function RatioEditor({ acts, cats = CAT, onChange }: RatioEditorProps) {
  const [width, setWidth] = useState(300);
  const containerRef = useRef<View>(null);
  const containerPageX = useRef(0);
  const activeIndex = useRef(-1);
  const actsRef = useRef(acts);
  actsRef.current = acts;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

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

  // track cumulative ratios for divider positions
  const dividerPositions: number[] = [];
  let cum = 0;
  for (let i = 0; i < acts.length - 1; i++) {
    cum += acts[i].ratio;
    dividerPositions.push(cum);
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
          {/* Segments */}
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            {acts.map((a, i) => {
              const c = cats[a.cat];
              return (
                <View key={i} style={[styles.segment, {
                  flex: a.ratio, backgroundColor: c ? c.color : C.outline,
                  borderTopLeftRadius: i === 0 ? 12 : 0,
                  borderBottomLeftRadius: i === 0 ? 12 : 0,
                  borderTopRightRadius: i === acts.length - 1 ? 12 : 0,
                  borderBottomRightRadius: i === acts.length - 1 ? 12 : 0,
                }]}>
                  {a.ratio >= 0.13 && (
                    <Text style={styles.segLabel}>
                      {c ? c.emoji : ''} {Math.round(a.ratio * 100)}%
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          {/* Divider handles */}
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

const styles = StyleSheet.create({
  container: { height: 40, borderRadius: 12, overflow: 'hidden', backgroundColor: C.surfaceHi },
  segment: { alignItems: 'center', justifyContent: 'center' },
  segLabel: { fontSize: 12, fontWeight: '800', color: '#0b0c0f' },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 22, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  dividerBar: { width: 4, height: 22, backgroundColor: '#fff', borderRadius: 999 },
});
```

---

## Task 10 — ProgressRing + Donut

**Files:** `src/components/ProgressRing.tsx`, `src/components/Donut.tsx`

- [ ] Create `src/components/ProgressRing.tsx`:
```tsx
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { C } from '@/constants/theme';

interface ProgressRingProps {
  progress: number; // 0–1
  accent: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}

export function ProgressRing({ progress, accent, size = 252, stroke = 15, children }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.min(1, Math.max(0, progress)));
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={C.surfaceHi} strokeWidth={stroke} />
        <Circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={accent} strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset} />
      </Svg>
      <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
```

- [ ] Create `src/components/Donut.tsx`:
```tsx
import React from 'react';
import Svg, { Circle } from 'react-native-svg';
import { getCatMap, CATEGORIES } from '@/data/mock-data';

const CAT = getCatMap(CATEGORIES);

interface DonutProps {
  data: { cat: string; hours: number }[];
  cats?: ReturnType<typeof getCatMap>;
  size?: number;
  thickness?: number;
}

export function Donut({ data, cats = CAT, size = 168, thickness = 30 }: DonutProps) {
  const total = data.reduce((s, d) => s + d.hours, 0);
  const r = (size - thickness) / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      {data.map((d, i) => {
        const frac = d.hours / total;
        const seg = (
          <Circle key={i} cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={cats[d.cat]?.color ?? '#666'}
            strokeWidth={thickness}
            strokeDasharray={`${circ * frac} ${circ * (1 - frac)}`}
            strokeDashoffset={-(circ * offset)} />
        );
        offset += frac;
        return seg;
      })}
    </Svg>
  );
}
```

---

## Task 11 — ProdSlider + Stepper

**Files:** `src/components/ProdSlider.tsx`, `src/components/Stepper.tsx`

- [ ] Create `src/components/ProdSlider.tsx`:
```tsx
import React, { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { C } from '@/constants/theme';

interface ProdSliderProps { value: number; onChange: (v: number) => void; accent: string; }

export function ProdSlider({ value, onChange, accent }: ProdSliderProps) {
  const [width, setWidth] = useState(300);
  const containerPageX = useRef(0);
  const containerRef = useRef<View>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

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
              backgroundColor: n <= value ? '#0b0c0f' : C.onFaint,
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

const styles = StyleSheet.create({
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
```

- [ ] Create `src/components/Stepper.tsx`:
```tsx
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { C, cardStyle as cs, Theme } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface StepperProps {
  label: string; unit?: string; value: number; setValue: (v: number) => void;
  min: number; max: number; step: number;
}

export function Stepper({ label, unit, value, setValue, min, max, step }: StepperProps) {
  const theme = useTheme();
  return (
    <View style={[cs(theme), styles.row]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <Pressable onPress={() => setValue(Math.max(min, value - step))}
          style={[styles.btn, { borderColor: C.outline }]}>
          <Text style={[styles.btnText, { color: theme.accent }]}>－</Text>
        </Pressable>
        <Text style={styles.value}>
          {value}{unit ? <Text style={styles.unit}> {unit}</Text> : null}
        </Text>
        <Pressable onPress={() => setValue(Math.min(max, value + step))}
          style={[styles.btn, { borderColor: C.outline }]}>
          <Text style={[styles.btnText, { color: theme.accent }]}>＋</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { padding: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 11 },
  label: { flex: 1, fontSize: 15, fontWeight: '600', color: C.onSurface },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  btn: { width: 32, height: 32, borderRadius: 999, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 18, fontWeight: '700', lineHeight: 20 },
  value: { minWidth: 56, textAlign: 'center', fontSize: 16, fontWeight: '700',
    color: C.onSurface, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12, color: C.onFaint, fontWeight: '600' },
});
```

---

## Task 12 — Navigation shell

**Files:** `src/app/_layout.tsx`, `src/app/app-tabs.tsx`, `src/app/stats.tsx`, `src/app/pomodoro.tsx`, `src/app/calendar.tsx`, `src/app/settings.tsx`

- [ ] Overwrite `src/app/_layout.tsx`:
```tsx
import '../global.css';
import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Stack, Tabs, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { ThemeContext } from '@/hooks/use-theme';
import { Theme, C, DEFAULT_ACCENT } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index',    icon: 'home',     label: 'Home' },
  { name: 'stats',    icon: 'stats',    label: 'Stats' },
  { name: 'pomodoro', icon: 'timer',    label: 'Pomodoro' },
  { name: 'calendar', icon: 'cal',      label: 'Calendar' },
  { name: 'settings', icon: 'settings', label: 'Settings' },
];

function NavBar({ state, navigation }: BottomTabBarProps) {
  const accent = DEFAULT_ACCENT; // will connect to theme context below
  return (
    <View style={navStyles.bar}>
      {TABS.map((tab, i) => {
        const on = state.index === i;
        return (
          <Pressable key={tab.name} style={navStyles.tab}
            onPress={() => navigation.navigate(tab.name)}>
            <View style={[navStyles.pill, on && { backgroundColor: accent + '33' }]}>
              <Icon name={tab.icon} size={23} color={on ? '#fff' : C.onVar} strokeWidth={on ? 2.3 : 2} />
            </View>
            <Text style={[navStyles.label, { color: on ? C.onSurface : C.onVar, fontWeight: on ? '700' : '500' }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const navStyles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around',
    paddingTop: 10, paddingBottom: 14, paddingHorizontal: 6,
    backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.outlineDim },
  tab: { flex: 1, alignItems: 'center', gap: 5 },
  pill: { width: 58, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11 },
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const [theme] = useState<Theme>({ accent: DEFAULT_ACCENT, cardStyle: 'filled', density: 'comfortable' });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeContext.Provider value={theme}>
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <Tabs
            screenOptions={{ headerShown: false }}
            tabBar={(props) => <NavBar {...props} />}
          >
            <Tabs.Screen name="index" />
            <Tabs.Screen name="stats" />
            <Tabs.Screen name="pomodoro" />
            <Tabs.Screen name="calendar" />
            <Tabs.Screen name="settings" />
          </Tabs>
        </View>
      </ThemeContext.Provider>
    </GestureHandlerRootView>
  );
}
```

- [ ] Create `src/app/stats.tsx`:
```tsx
import { StatsScreen } from '@/features/stats/StatsScreen';
export default StatsScreen;
```

- [ ] Create `src/app/pomodoro.tsx`:
```tsx
import { PomodoroScreen } from '@/features/pomodoro/PomodoroScreen';
export default PomodoroScreen;
```

- [ ] Create `src/app/calendar.tsx`:
```tsx
import { CalendarScreen } from '@/features/calendar/CalendarScreen';
export default CalendarScreen;
```

- [ ] Create `src/app/settings.tsx`:
```tsx
import { SettingsScreen } from '@/features/settings/SettingsScreen';
export default SettingsScreen;
```

- [ ] Overwrite `src/app/index.tsx`:
```tsx
import { HomeScreen } from '@/features/home/HomeScreen';
export default HomeScreen;
```

---

## Task 13 — Home feature

**Files:** `src/features/home/EntryCard.tsx`, `src/features/home/NewEntrySheet.tsx`, `src/features/home/HomeScreen.tsx`

- [ ] Create `src/features/home/EntryCard.tsx`:
```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Entry, CATEGORIES, getCatMap } from '@/data/mock-data';
import { C, cardStyle, dm } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';

const CAT = getCatMap(CATEGORIES);

export function EntryCard({ e }: { e: Entry }) {
  const theme = useTheme();
  const m = dm(theme.density);
  const multi = e.acts.length > 1;
  return (
    <View style={[cardStyle(theme), { padding: m.pad, gap: 10 }]}>
      <View style={styles.row}>
        <Text style={styles.slot}>{e.start}–{e.end} {e.ampm}</Text>
        <ProdDots value={e.prod} accent={theme.accent} />
      </View>
      <View style={styles.chips}>
        {e.acts.map((a, i) => {
          const c = CAT[a.cat];
          return c ? <CategoryChip key={i} catObj={c} size="sm" /> : null;
        })}
      </View>
      {multi && <RatioBar acts={e.acts} height={20} />}
      <Text style={[styles.note, { fontSize: m.noteFontSize }]}>{e.note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { color: C.onSurface, lineHeight: 20 },
});
```

- [ ] Create `src/features/home/NewEntrySheet.tsx`:
```tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { RatioEditor } from '@/components/RatioEditor';
import { ProdSlider } from '@/components/ProdSlider';
import { Icon } from '@/components/Icon';
import { Category, Activity, getCatMap } from '@/data/mock-data';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  open: boolean;
  onClose: () => void;
  slot: string;
  cats: Category[];
  defaultCat: string;
}

export function NewEntrySheet({ open, onClose, slot, cats, defaultCat }: Props) {
  const theme = useTheme();
  const catMap = getCatMap(cats);
  const equalize = (list: Activity[]) => list.map((a) => ({ ...a, ratio: 1 / list.length }));

  const [acts, setActs] = useState<Activity[]>([{ cat: defaultCat, ratio: 1 }]);
  const [prod, setProd] = useState(4);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) { setActs([{ cat: defaultCat, ratio: 1 }]); setProd(4); setNote(''); }
  }, [open, defaultCat]);

  const toggleCat = (id: string) => {
    const idx = acts.findIndex((a) => a.cat === id);
    if (idx >= 0) {
      if (acts.length === 1) return;
      setActs(equalize(acts.filter((a) => a.cat !== id)));
    } else {
      setActs(equalize([...acts, { cat: id, ratio: 0 }]));
    }
  };

  const multi = acts.length > 1;

  return (
    <Sheet open={open} onClose={onClose} maxH={680}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.logging, { color: theme.accent }]}>LOGGING</Text>
            <Text style={styles.slot}>{slot}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Activities</Text>
            <Text style={styles.hint}>{multi ? 'Drag dividers to split' : 'Tap more than one to split'}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}
            contentContainerStyle={{ gap: 9, paddingHorizontal: 0 }}>
            {cats.map((c) => (
              <CategoryChip key={c.id} catObj={c}
                selected={acts.some((a) => a.cat === c.id)}
                onPress={() => toggleCat(c.id)} />
            ))}
          </ScrollView>
          {multi && (
            <View style={{ marginTop: 16 }}>
              <RatioEditor acts={acts} cats={getCatMap(cats)} onChange={setActs} />
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Productivity</Text>
            <Text style={[styles.prodNum, { color: theme.accent }]}>
              {prod}<Text style={styles.prodOf}> / 5</Text>
            </Text>
          </View>
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
        </View>

        <Text style={[styles.label, { marginTop: 18, marginBottom: 10 }]}>Note (optional)</Text>
        <TextInput
          value={note} onChangeText={setNote} multiline numberOfLines={3}
          placeholder="What did you work on?" placeholderTextColor={C.onFaint}
          style={[styles.textInput, { borderColor: C.outline }]}
          onFocus={(e) => (e.target as any).setNativeProps?.({ style: { borderColor: theme.accent } })}
        />

        <Pressable onPress={onClose}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.saveTxt}>Save Entry</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  logging: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.5 },
  slot: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 18 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.onVar, letterSpacing: 0.2 },
  hint: { fontSize: 11.5, color: C.onFaint, fontWeight: '600' },
  chips: { marginHorizontal: -20 },
  prodNum: { fontSize: 15, fontWeight: '800' },
  prodOf: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
  textInput: { backgroundColor: C.surfaceLow, borderWidth: 1, borderRadius: 16,
    padding: 13, color: C.onSurface, fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  saveBtn: { marginTop: 18, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
```

- [ ] Create `src/features/home/HomeScreen.tsx`:
```tsx
import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { EntryCard } from './EntryCard';
import { NewEntrySheet } from './NewEntrySheet';
import { TODAY_ENTRIES, CATEGORIES } from '@/data/mock-data';
import { C, cardStyle, dm, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function HomeScreen() {
  const theme = useTheme();
  const m = dm(theme.density);
  const [dayOffset, setDayOffset] = useState(0);
  const [entrySheet, setEntrySheet] = useState<string | null>(null);

  const label = dayOffset === 0 ? 'Today' : dayOffset === -1 ? 'Yesterday' : dayOffset === 1 ? 'Tomorrow' : `${dayOffset > 0 ? '+' : ''}${dayOffset}d`;

  return (
    <View style={styles.container}>
      <Header title="Aware" subtitle="Daily journal" />

      {/* Date nav */}
      <View style={styles.dateNav}>
        <Pressable onPress={() => setDayOffset((d) => d - 1)} style={styles.iconBtn}>
          <Icon name="chevL" size={22} color={C.onVar} />
        </Pressable>
        <Text style={styles.dateStr}>Mon, Jun 1</Text>
        <Pressable onPress={() => setDayOffset(0)}
          style={[styles.pill, { backgroundColor: dayOffset === 0 ? theme.accent : C.surfaceHi }]}>
          <Text style={[styles.pillTxt, { color: dayOffset === 0 ? '#fff' : C.onVar }]}>{label}</Text>
        </Pressable>
        <Pressable onPress={() => setDayOffset((d) => d + 1)} style={styles.iconBtn}>
          <Icon name="chevR" size={22} color={C.onVar} />
        </Pressable>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}>
        {TODAY_ENTRIES.map((e, i) => <EntryCard key={i} e={e} />)}

        {/* Empty slot */}
        <Pressable onPress={() => setEntrySheet('3:00–4:00 PM')}
          style={[cardStyle(theme), styles.emptySlot, { borderColor: C.outline }]}>
          <View style={[styles.plusCircle, { backgroundColor: C.surfaceHi }]}>
            <Icon name="plus" size={18} color={theme.accent} />
          </View>
          <View>
            <Text style={styles.emptyTime}>3:00–4:00 PM</Text>
            <Text style={styles.emptyHint}>Nothing logged yet — tap to add</Text>
          </View>
        </Pressable>
      </ScrollView>

      {/* FAB */}
      <Pressable onPress={() => setEntrySheet('3:00–4:00 PM')}
        style={[styles.fab, { backgroundColor: theme.accent }]}>
        <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
      </Pressable>

      <NewEntrySheet
        open={!!entrySheet}
        onClose={() => setEntrySheet(null)}
        slot={entrySheet ?? ''}
        cats={CATEGORIES}
        defaultCat="deep"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  dateNav: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 14 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dateStr: { flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700', color: C.onSurface },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  pillTxt: { fontSize: 12.5, fontWeight: '700' },
  scroll: { flex: 1 },
  emptySlot: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', backgroundColor: 'transparent' },
  plusCircle: { width: 30, height: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  emptyTime: { fontSize: 13, fontWeight: '600', color: C.onVar },
  emptyHint: { fontSize: 12.5, color: C.onFaint },
  fab: { position: 'absolute', right: 18, bottom: BottomTabInset + 22, width: 60, height: 60,
    borderRadius: 20, alignItems: 'center', justifyContent: 'center', elevation: 8 },
});
```

---

## Task 14 — Stats screen

**Files:** `src/features/stats/StatsScreen.tsx`

- [ ] Create `src/features/stats/StatsScreen.tsx`:
```tsx
import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Donut } from '@/components/Donut';
import { Icon } from '@/components/Icon';
import { WEEK_STATS, CATEGORIES, getCatMap } from '@/data/mock-data';
import { C, cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CAT = getCatMap(CATEGORIES);

export function StatsScreen() {
  const theme = useTheme();
  const [range, setRange] = useState<'today' | 'week' | 'month'>('week');
  const sorted = [...WEEK_STATS].sort((a, b) => b.hours - a.hours);
  const total = sorted.reduce((s, d) => s + d.hours, 0);

  return (
    <View style={styles.container}>
      <Header title="Stats" subtitle="Insights" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        {/* Range toggle */}
        <View style={styles.toggle}>
          {(['today', 'week', 'month'] as const).map((k, _, arr) => {
            const labels = { today: 'Today', week: 'This Week', month: 'This Month' };
            const on = range === k;
            return (
              <Pressable key={k} onPress={() => setRange(k)}
                style={[styles.toggleBtn, { backgroundColor: on ? theme.accent : 'transparent', flex: 1 }]}>
                <Text style={[styles.toggleTxt, { color: on ? '#fff' : C.onVar }]}>{labels[k]}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Donut + legend */}
        <View style={[cardStyle(theme), styles.donutCard]}>
          <View style={{ position: 'relative' }}>
            <Donut data={sorted} cats={CAT} />
            <View style={styles.donutCenter}>
              <Text style={styles.totalHours}>{total.toFixed(0)}h</Text>
              <Text style={styles.tracked}>tracked</Text>
            </View>
          </View>
          <View style={styles.legend}>
            {sorted.map((d) => (
              <View key={d.cat} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: CAT[d.cat]?.color }]} />
                <Text style={styles.legendLabel} numberOfLines={1}>{CAT[d.cat]?.emoji} {CAT[d.cat]?.label}</Text>
                <Text style={styles.legendPct}>{Math.round(d.hours / total * 100)}%</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Summary cards */}
        <View style={styles.summaryRow}>
          <View style={[cardStyle(theme), styles.summaryCard]}>
            <Text style={styles.summaryTitle}>Avg. Productivity</Text>
            <View style={styles.summaryVal}>
              <Text style={styles.bigNum}>3.8</Text>
              <View style={styles.delta}>
                <Icon name="up" size={14} color={C.green} />
                <Text style={[styles.deltaNum, { color: C.green }]}>0.4</Text>
              </View>
            </View>
          </View>
          <View style={[cardStyle(theme), styles.summaryCard]}>
            <Text style={styles.summaryTitle}>Top Category</Text>
            <View style={styles.topCat}>
              <Text style={{ fontSize: 20 }}>💻</Text>
              <Text style={styles.topCatName}>Deep Work</Text>
            </View>
          </View>
        </View>

        {/* Table */}
        <View style={[cardStyle(theme), { overflow: 'hidden' }]}>
          <View style={styles.tableHeader}>
            {['Category', 'Hours', '%', 'Avg.'].map((h, i) => (
              <Text key={h} style={[styles.tableHead, i > 0 && { textAlign: 'right' }]}>{h}</Text>
            ))}
          </View>
          {sorted.map((d, i) => (
            <View key={d.cat} style={[styles.tableRow, { backgroundColor: i % 2 ? 'transparent' : 'rgba(255,255,255,0.025)' }]}>
              <View style={styles.catCell}>
                <View style={[styles.catDot, { backgroundColor: CAT[d.cat]?.color }]} />
                <Text style={styles.catName} numberOfLines={1}>{CAT[d.cat]?.label}</Text>
              </View>
              <Text style={styles.tableNum}>{d.hours.toFixed(1)}</Text>
              <Text style={styles.tableNum}>{Math.round(d.hours / total * 100)}</Text>
              <Text style={[styles.tableNum, { fontWeight: '700', color: d.avg > 3 ? C.green : C.red }]}>{d.avg.toFixed(1)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  toggle: { flexDirection: 'row', backgroundColor: C.surfaceLow, borderRadius: 999, padding: 4, marginBottom: 18 },
  toggleBtn: { paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  toggleTxt: { fontSize: 13, fontWeight: '700' },
  donutCard: { padding: 18, flexDirection: 'row', gap: 18, alignItems: 'center', marginBottom: 13 },
  donutCenter: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  totalHours: { fontSize: 27, fontWeight: '700', color: C.onSurface, lineHeight: 30 },
  tracked: { fontSize: 11, color: C.onVar, fontWeight: '600', marginTop: 3 },
  legend: { flex: 1, gap: 9 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  legendLabel: { flex: 1, fontSize: 12.5, color: C.onSurface, fontWeight: '600' },
  legendPct: { fontSize: 12.5, color: C.onVar, fontWeight: '600' },
  summaryRow: { flexDirection: 'row', gap: 13, marginBottom: 13 },
  summaryCard: { flex: 1, padding: 15 },
  summaryTitle: { fontSize: 11.5, color: C.onFaint, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryVal: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  bigNum: { fontSize: 28, fontWeight: '700', color: C.onSurface },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  deltaNum: { fontSize: 13, fontWeight: '700' },
  topCat: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  topCatName: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  tableHeader: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10 },
  tableHead: { flex: 1, fontSize: 11, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.4 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11 },
  catCell: { flex: 1.6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  catDot: { width: 8, height: 8, borderRadius: 2.5 },
  catName: { fontSize: 13, color: C.onSurface, fontWeight: '600', flex: 1 },
  tableNum: { flex: 0.8, textAlign: 'right', fontSize: 13, color: C.onVar },
});
```

---

## Task 15 — Pomodoro feature

**Files:** `src/features/pomodoro/use-pomodoro.ts`, `src/features/pomodoro/PomoSettingsSheet.tsx`, `src/features/pomodoro/PomodoroScreen.tsx`

- [ ] Create `src/features/pomodoro/use-pomodoro.ts`:
```ts
import { useState, useEffect, useRef } from 'react';

interface PomodoroConfig { work: number; brk: number; cycles: number; }

export function usePomodoro() {
  const [config, setConfig] = useState<PomodoroConfig>({ work: 25, brk: 5, cycles: 4 });
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [cycle, setCycle] = useState(1);
  const [total, setTotal] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(24 * 60 + 32);
  const [running, setRunning] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) { if (intervalRef.current) clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        setPhase((ph) => {
          if (ph === 'work') {
            setTotal(config.brk * 60);
            setTimeout(() => setSecondsLeft(config.brk * 60), 0);
            return 'break';
          }
          setCycle((c) => Math.min(config.cycles, c + 1));
          setTotal(config.work * 60);
          setTimeout(() => setSecondsLeft(config.work * 60), 0);
          return 'work';
        });
        return 0;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, config]);

  const toggle = () => setRunning((r) => !r);
  const restart = () => {
    const dur = (phase === 'work' ? config.work : config.brk) * 60;
    setTotal(dur); setSecondsLeft(dur); setRunning(true);
  };
  const stop = () => {
    setPhase('work'); setCycle(1);
    setTotal(config.work * 60); setSecondsLeft(config.work * 60); setRunning(false);
  };
  const apply = (cfg: PomodoroConfig) => {
    setConfig(cfg); setPhase('work'); setCycle(1);
    setTotal(cfg.work * 60); setSecondsLeft(cfg.work * 60); setRunning(false);
  };

  return { config, phase, cycle, totalCycles: config.cycles, total, secondsLeft, running, toggle, restart, stop, apply };
}
```

- [ ] Create `src/features/pomodoro/PomoSettingsSheet.tsx`:
```tsx
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { Icon } from '@/components/Icon';
import { C } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Config { work: number; brk: number; cycles: number; }
interface Props { open: boolean; onClose: () => void; config: Config; onApply: (c: Config) => void; }

export function PomoSettingsSheet({ open, onClose, config, onApply }: Props) {
  const theme = useTheme();
  const [work, setWork] = useState(config.work);
  const [brk, setBrk] = useState(config.brk);
  const [cycles, setCycles] = useState(config.cycles);
  useEffect(() => { if (open) { setWork(config.work); setBrk(config.brk); setCycles(config.cycles); } }, [open]);

  return (
    <Sheet open={open} onClose={onClose} maxH={460}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Timer settings</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>
        <Stepper label="Work" unit="min" value={work} setValue={setWork} min={5} max={60} step={5} />
        <Stepper label="Break" unit="min" value={brk} setValue={setBrk} min={1} max={30} step={1} />
        <Stepper label="Cycles" value={cycles} setValue={setCycles} min={1} max={8} step={1} />
        <Pressable onPress={() => { onApply({ work, brk, cycles }); onClose(); }}
          style={[styles.applyBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.applyTxt}>Apply</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  applyBtn: { marginTop: 20, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  applyTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
```

- [ ] Create `src/features/pomodoro/PomodoroScreen.tsx`:
```tsx
import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon } from '@/components/Icon';
import { ProgressRing } from '@/components/ProgressRing';
import { PomoSettingsSheet } from './PomoSettingsSheet';
import { usePomodoro } from './use-pomodoro';
import { C, cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function PomodoroScreen() {
  const theme = useTheme();
  const timer = usePomodoro();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { secondsLeft, total, running, cycle, totalCycles, phase, toggle, restart, stop } = timer;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progress = 1 - secondsLeft / total;
  const isBreak = phase === 'break';
  const ringColor = isBreak ? C.green : theme.accent;

  return (
    <View style={styles.container}>
      <Header title="Pomodoro"
        action={
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="settings" size={22} color={C.onVar} />
          </Pressable>
        } />

      <View style={styles.body}>
        {/* Phase pill */}
        <View style={[styles.phasePill, { backgroundColor: isBreak ? C.greenDim : theme.accent + '22' }]}>
          <View style={[styles.pulseDot, { backgroundColor: isBreak ? C.green : theme.accent }]} />
          <Text style={[styles.phaseText, { color: isBreak ? C.green : theme.accent }]}>
            {isBreak ? 'Break' : 'Work Session'} — Cycle {cycle} of {totalCycles}
          </Text>
        </View>

        <ProgressRing progress={progress} accent={ringColor} size={252} stroke={15}>
          <Text style={styles.countdown}>{mm}:{ss}</Text>
          <Text style={styles.status}>{running ? 'remaining' : 'paused'}</Text>
        </ProgressRing>

        {/* Controls */}
        <View style={styles.controls}>
          <RoundBtn icon="restart" label="Restart" onPress={restart} />
          <Pressable onPress={toggle}
            style={[styles.playBtn, { backgroundColor: ringColor }]}>
            <Icon name={running ? 'pause' : 'play'} size={34} color="#fff" />
          </Pressable>
          <RoundBtn icon="stop" label="Stop" onPress={stop} />
        </View>
      </View>

      {/* Config card */}
      <View style={{ paddingHorizontal: 16, paddingBottom: BottomTabInset + 24 }}>
        <View style={[cardStyle(theme), styles.configCard]}>
          <View style={[styles.configIcon, { backgroundColor: theme.accent + '1f' }]}>
            <Icon name="timer" size={22} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.configLabel}>Current preset</Text>
            <Text style={styles.configVal}>{timer.config.work} min work · {timer.config.brk} min break</Text>
          </View>
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="edit" size={20} color={C.onVar} />
          </Pressable>
        </View>
      </View>

      <PomoSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)}
        config={timer.config} onApply={timer.apply} />
    </View>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.roundBtn}>
      <View style={styles.roundBtnCircle}>
        <Icon name={icon} size={22} color={C.onSurface} />
      </View>
      <Text style={styles.roundBtnLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 30 },
  phasePill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999 },
  pulseDot: { width: 7, height: 7, borderRadius: 999 },
  phaseText: { fontSize: 13.5, fontWeight: '700' },
  countdown: { fontSize: 58, fontWeight: '700', color: C.onSurface, letterSpacing: -1, lineHeight: 60 },
  status: { fontSize: 13, color: C.onVar, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 6 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  playBtn: { width: 84, height: 84, borderRadius: 999, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  roundBtn: { alignItems: 'center', gap: 7 },
  roundBtnCircle: { width: 56, height: 56, borderRadius: 999, backgroundColor: C.surfaceHi, alignItems: 'center', justifyContent: 'center' },
  roundBtnLabel: { fontSize: 11.5, color: C.onVar, fontWeight: '600' },
  configCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  configIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  configLabel: { fontSize: 11.5, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.5 },
  configVal: { fontSize: 15, fontWeight: '600', color: C.onSurface, marginTop: 2 },
});
```

---

## Task 16 — Calendar feature

**Files:** `src/features/calendar/DayDetailSheet.tsx`, `src/features/calendar/CalendarScreen.tsx`

- [ ] Create `src/features/calendar/DayDetailSheet.tsx`:
```tsx
import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { ProdDots } from '@/components/ProdDots';
import { RatioBar } from '@/components/RatioBar';
import { Icon } from '@/components/Icon';
import { DAY_ENTRIES, CATEGORIES, getCatMap } from '@/data/mock-data';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CAT = getCatMap(CATEGORIES);

interface Props { open: boolean; onClose: () => void; day: number | null; avg: number | null; }

export function DayDetailSheet({ open, onClose, day, avg }: Props) {
  const theme = useTheme();
  if (day === null) return null;
  const productive = (avg ?? 0) > 3;

  return (
    <Sheet open={open} onClose={onClose} maxH={540}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.dateLabel}>June {day}, 2026</Text>
            <Text style={styles.count}>{DAY_ENTRIES.length} entries logged</Text>
          </View>
          <View style={[styles.avgBadge, { backgroundColor: productive ? C.greenDim : C.redDim }]}>
            <View style={[styles.dot, { backgroundColor: productive ? C.green : C.red }]} />
            <Text style={[styles.avgTxt, { color: productive ? C.green : C.red }]}>
              Avg {avg?.toFixed(1) ?? '—'}
            </Text>
          </View>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
          {DAY_ENTRIES.map((e, i) => (
            <View key={i} style={[cardStyle(theme), { padding: 14, gap: 9 }]}>
              <View style={styles.entryRow}>
                <Text style={styles.slot}>{e.slot}</Text>
                <ProdDots value={e.prod} accent={theme.accent} size={7} />
              </View>
              <View style={styles.chips}>
                {e.acts.map((a, j) => {
                  const c = CAT[a.cat];
                  return c ? <CategoryChip key={j} catObj={c} size="sm" /> : null;
                })}
              </View>
              {e.acts.length > 1 && <RatioBar acts={e.acts} height={18} />}
              <Text style={styles.note}>{e.note}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  dateLabel: { fontSize: 11.5, fontWeight: '700', color: C.onFaint, textTransform: 'uppercase', letterSpacing: 0.5 },
  count: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 2 },
  avgBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  dot: { width: 7, height: 7, borderRadius: 999 },
  avgTxt: { fontSize: 13, fontWeight: '700' },
  entryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { fontSize: 13, color: C.onSurface, lineHeight: 18.5 },
});
```

- [ ] Create `src/features/calendar/CalendarScreen.tsx`:
```tsx
import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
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
        {/* Summary */}
        <View style={[cardStyle(theme), styles.summary]}>
          <SummaryStat dot={C.green} value="18" label="Productive" />
          <View style={styles.divider} />
          <SummaryStat dot={C.red} value="5" label="Low" />
          <View style={styles.divider} />
          <SummaryStat icon="flame" value="6" label="Streak" accent={theme.accent} />
        </View>

        {/* Weekday header */}
        <View style={styles.weekHeader}>
          {WEEKDAYS.map((w, i) => (
            <Text key={i} style={styles.weekDay}>{w}</Text>
          ))}
        </View>

        {/* Day grid */}
        <View style={styles.grid}>
          {Array.from({ length: DAYS_IN_MONTH }, (_, i) => i + 1).map((d) => {
            const s = getDayStyle(d);
            const isToday = d === CALENDAR_TODAY;
            const hasData = DAY_DATA[d] !== undefined && d <= CALENDAR_TODAY;
            return (
              <Pressable key={d} onPress={() => hasData && setDaySheet({ day: d, avg: DAY_DATA[d]! })}
                style={[styles.dayCell, {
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

        {/* Legend */}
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
  weekDay: { flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '700', color: C.onFaint },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 20 },
  dayCell: { width: '13%', aspectRatio: 1, borderRadius: 13, alignItems: 'center',
    justifyContent: 'center', gap: 3 },
  dayNum: { fontSize: 14 },
  dot: { width: 5, height: 5, borderRadius: 999 },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center', flexWrap: 'wrap' },
  legendSw: { width: 14, height: 14, borderRadius: 5, borderWidth: 1 },
});
```

---

## Task 17 — Settings feature

**Files:** `src/features/settings/CategoryManageSheet.tsx`, `src/features/settings/ReminderSheet.tsx`, `src/features/settings/SettingsScreen.tsx`

- [ ] Create `src/features/settings/CategoryManageSheet.tsx`:
```tsx
import React from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { Category, CAT_PALETTE } from '@/data/mock-data';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  open: boolean; onClose: () => void;
  cats: Category[]; setCats: (c: Category[]) => void;
  defaultCat: string; setDefaultCat: (id: string) => void;
}

export function CategoryManageSheet({ open, onClose, cats, setCats, defaultCat, setDefaultCat }: Props) {
  const theme = useTheme();

  const rename = (id: string, label: string) =>
    setCats(cats.map((c) => c.id === id ? { ...c, label } : c));

  const cycleColor = (id: string) => {
    const cur = cats.find((c) => c.id === id)!;
    const idx = CAT_PALETTE.indexOf(cur.color);
    const next = CAT_PALETTE[(idx + 1) % CAT_PALETTE.length];
    setCats(cats.map((c) => c.id === id ? { ...c, color: next } : c));
  };

  const remove = (id: string) => {
    if (cats.length <= 1) return;
    const rest = cats.filter((c) => c.id !== id);
    setCats(rest);
    if (defaultCat === id) setDefaultCat(rest[0].id);
  };

  const add = () => {
    const id = 'cat' + Date.now();
    setCats([...cats, { id, emoji: '✨', label: 'New Activity', color: CAT_PALETTE[cats.length % CAT_PALETTE.length] }]);
  };

  return (
    <Sheet open={open} onClose={onClose} maxH={700}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Categories</Text>
            <Text style={styles.sub}>Tap the dot to recolor · star sets the default</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 9 }} showsVerticalScrollIndicator={false}>
          {cats.map((c) => {
            const isDefault = c.id === defaultCat;
            return (
              <View key={c.id} style={[cardStyle(theme), styles.catRow]}>
                <Pressable onPress={() => cycleColor(c.id)}
                  style={[styles.colorDot, { backgroundColor: c.color }]} />
                <Text style={{ fontSize: 18 }}>{c.emoji}</Text>
                <TextInput value={c.label} onChangeText={(v) => rename(c.id, v)}
                  style={styles.nameInput} />
                <Pressable onPress={() => setDefaultCat(c.id)}
                  style={[styles.iconBtn, { backgroundColor: isDefault ? theme.accent + '26' : 'transparent' }]}>
                  <StarIcon filled={isDefault} color={isDefault ? theme.accent : C.onFaint} />
                </Pressable>
                <Pressable onPress={() => remove(c.id)} style={styles.iconBtn}>
                  <TrashIcon />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
        <Pressable onPress={add} style={[styles.addBtn, { borderColor: C.outline }]}>
          <Icon name="plus" size={18} color={theme.accent} />
          <Text style={[styles.addTxt, { color: theme.accent }]}>Add category</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function StarIcon({ filled, color }: { filled: boolean; color: string }) {
  return (
    <Icon name="check" size={18} color={filled ? color : color} />
  );
}
function TrashIcon() {
  return <Icon name="close" size={18} color={C.onFaint} />;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  sub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  catRow: { padding: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  colorDot: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)' },
  nameInput: { flex: 1, backgroundColor: 'transparent', color: C.onSurface, fontSize: 14.5, fontWeight: '600' },
  iconBtn: { width: 34, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  addBtn: { marginTop: 14, paddingVertical: 13, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addTxt: { fontSize: 14.5, fontWeight: '700' },
});
```

- [ ] Create `src/features/settings/ReminderSheet.tsx`:
```tsx
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ReminderValue { h: number; m: number; ampm: 'AM' | 'PM'; repeat: string; }
interface Props { open: boolean; onClose: () => void; value: ReminderValue; onApply: (v: ReminderValue) => void; }

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const theme = useTheme();
  const [h, setH] = useState(value.h);
  const [m, setM] = useState(value.m);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(value.ampm);
  const [repeat, setRepeat] = useState(value.repeat);
  useEffect(() => { if (open) { setH(value.h); setM(value.m); setAmpm(value.ampm); setRepeat(value.repeat); } }, [open]);

  const wrap = (v: number, lo: number, hi: number) => v > hi ? lo : v < lo ? hi : v;

  return (
    <Sheet open={open} onClose={onClose} maxH={560}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        {/* Time wheel */}
        <View style={[cardStyle(theme), styles.timeWheel]}>
          <TimeColumn value={String(h).padStart(2, '0')} up={() => setH(wrap(h + 1, 1, 12))} down={() => setH(wrap(h - 1, 1, 12))} accent={theme.accent} />
          <Text style={styles.colon}>:</Text>
          <TimeColumn value={String(m).padStart(2, '0')} up={() => setM(wrap(m + 5, 0, 55))} down={() => setM(wrap(m - 5, 0, 55))} accent={theme.accent} />
          <View style={styles.ampmGroup}>
            {(['AM', 'PM'] as const).map((p) => (
              <Pressable key={p} onPress={() => setAmpm(p)}
                style={[styles.ampmBtn, { backgroundColor: ampm === p ? theme.accent : C.surfaceHi }]}>
                <Text style={[styles.ampmTxt, { color: ampm === p ? '#fff' : C.onVar }]}>{p}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Text style={styles.repeatLabel}>Repeat</Text>
        <View style={styles.repeatRow}>
          {['Every day', 'Weekdays', 'Weekends'].map((r) => (
            <Pressable key={r} onPress={() => setRepeat(r)}
              style={[styles.repeatBtn, {
                borderColor: repeat === r ? theme.accent : C.outline,
                backgroundColor: repeat === r ? theme.accent + '1f' : 'transparent',
              }]}>
              <Text style={[styles.repeatTxt, { color: repeat === r ? theme.accent : C.onVar }]}>{r}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => { onApply({ h, m, ampm, repeat }); onClose(); }}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function TimeColumn({ value, up, down, accent }: { value: string; up: () => void; down: () => void; accent: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Pressable onPress={up}>
        <Icon name="chevU" size={20} color={accent} />
      </Pressable>
      <Text style={styles.timeVal}>{value}</Text>
      <Pressable onPress={down}>
        <Icon name="chevD" size={20} color={accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  timeWheel: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 16 },
  colon: { fontSize: 34, fontWeight: '800', color: C.onFaint, paddingBottom: 2 },
  timeVal: { fontSize: 40, fontWeight: '800', color: C.onSurface, lineHeight: 42 },
  ampmGroup: { flexDirection: 'column', gap: 6, marginLeft: 6 },
  ampmBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  ampmTxt: { fontSize: 14, fontWeight: '700' },
  repeatLabel: { fontSize: 12.5, fontWeight: '700', color: C.onVar, marginBottom: 10, letterSpacing: 0.2 },
  repeatRow: { flexDirection: 'row', gap: 8 },
  repeatBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  repeatTxt: { fontSize: 12.5, fontWeight: '700' },
  saveBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
```

- [ ] Create `src/features/settings/SettingsScreen.tsx`:
```tsx
import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Toggle } from '@/components/Toggle';
import { Icon } from '@/components/Icon';
import { CategoryManageSheet } from './CategoryManageSheet';
import { ReminderSheet, ReminderValue } from './ReminderSheet';
import { CATEGORIES, Category, getCatMap } from '@/data/mock-data';
import { C, cardStyle, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function SettingsScreen() {
  const theme = useTheme();
  const [cats, setCats] = useState<Category[]>(CATEGORIES);
  const [defaultCat, setDefaultCat] = useState('deep');
  const [reminderOn, setReminderOn] = useState(true);
  const [reminder, setReminder] = useState<ReminderValue>({ h: 8, m: 0, ampm: 'PM', repeat: 'Every day' });
  const [catSheet, setCatSheet] = useState(false);
  const [reminderSheet, setReminderSheet] = useState(false);

  const catMap = getCatMap(cats);
  const fmtTime = `${reminder.h}:${String(reminder.m).padStart(2, '0')} ${reminder.ampm}`;
  const defLabel = catMap[defaultCat]?.label ?? '—';

  return (
    <View style={styles.container}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        {/* Profile */}
        <View style={[cardStyle(theme), styles.profile]}>
          <View style={[styles.avatar, { backgroundColor: theme.accent + '33' }]}>
            <Text style={styles.avatarTxt}>JM</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Jordan Maker</Text>
            <Text style={styles.email}>jordan@rallx.app · 142-day journal</Text>
          </View>
        </View>

        <SectionLabel accent={theme.accent}>Notifications</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Daily reminder" sub={reminderOn ? 'On' : 'Off'} />
          <Toggle on={reminderOn} accent={theme.accent} onPress={() => setReminderOn(!reminderOn)} />
        </View>
        <Pressable onPress={() => reminderOn && setReminderSheet(true)}
          style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Reminder time" sub={`${fmtTime} · ${reminder.repeat}`} dim={!reminderOn} />
          <Icon name="chevR" size={20} color={C.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent}>Journaling</SectionLabel>
        <Pressable onPress={() => setCatSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Manage categories" sub={`${cats.length} categories · default ${defLabel}`} />
          <Icon name="chevR" size={20} color={C.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent}>Appearance</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Theme" sub="Dark" />
          <Icon name="chevR" size={20} color={C.onFaint} />
        </View>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Week starts on" sub="Monday" />
          <Icon name="chevR" size={20} color={C.onFaint} />
        </View>

        <SectionLabel accent={theme.accent}>Data</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Backup & sync" sub="Connected" />
          <Icon name="chevR" size={20} color={C.onFaint} />
        </View>
      </ScrollView>

      <CategoryManageSheet open={catSheet} onClose={() => setCatSheet(false)}
        cats={cats} setCats={setCats} defaultCat={defaultCat} setDefaultCat={setDefaultCat} />
      <ReminderSheet open={reminderSheet} onClose={() => setReminderSheet(false)}
        value={reminder} onApply={setReminder} />
    </View>
  );
}

function SectionLabel({ children, accent }: { children: string; accent: string }) {
  return <Text style={[styles.sectionLabel, { color: accent }]}>{children}</Text>;
}
function RowText({ label, sub, dim }: { label: string; sub?: string; dim?: boolean }) {
  return (
    <View style={[{ flex: 1 }, dim && { opacity: 0.45 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      {sub && <Text style={styles.rowSub}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  profile: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  avatar: { width: 50, height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 20, fontWeight: '800', color: '#fff' },
  name: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  email: { fontSize: 12.5, color: C.onVar },
  sectionLabel: { fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 18, marginBottom: 8, marginHorizontal: 6 },
  row: { padding: 13, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  rowBtn: { width: '100%' },
  rowLabel: { fontSize: 14.5, fontWeight: '600', color: C.onSurface },
  rowSub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
});
```

---

## Task 18 — Final verification + commit

- [ ] Run the app on Android:
```bash
pnpm run android
```

- [ ] Verify each screen renders: Home, Stats, Pomodoro, Calendar, Settings.
- [ ] Verify FAB opens NewEntrySheet, category chips are tappable, ratio editor drags.
- [ ] Verify Pomodoro timer ticks, Pause/Restart/Stop work.
- [ ] Verify Calendar day tap opens DayDetailSheet.
- [ ] Verify Settings → Manage Categories and Reminder sheets open.
- [ ] Fix any TypeScript or import errors surfaced by `pnpm run lint`.

- [ ] Stage all new files:
```bash
git add -A
```

- [ ] Single commit:
```bash
git commit -m "$(cat <<'EOF'
feat: implement full UI — 5 screens, 5 sheets, NativeWind, mock data

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review Notes

- All 7 design requirements from chat transcript are covered: multi-activity entries (Task 9, 13), ratio editor (Task 9), ratio bar on home/calendar (Task 8), today accent fill not badge (Task 16), settings categories management (Task 17), reminder time picker (Task 17), removed auto-fill/export.
- Types are consistent: `Activity`, `Category`, `Entry`, `DayEntry` defined once in `mock-data.ts`, imported everywhere.
- `cardStyle(theme)` and `dm(density)` used throughout screens — no raw pixel guessing.
- `BottomTabInset = 80` added to every scrollable screen's `paddingBottom`.
- `GestureHandlerRootView` wraps app in `_layout.tsx`.
- All hooks called unconditionally (Sheet, Toggle use Reanimated at top before any returns).
