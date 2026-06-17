# Home Screen Slot Filter — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the eye/eyeOff toggle in the home screen date nav with a collapsible filter panel that lets users set an hour range (dual-thumb slider) and show/hide empty slots.

**Architecture:** A filter icon in the date nav row toggles a `FilterPanel` component that animates open/shut using Reanimated. `FilterPanel` houses a custom `HourRangeSlider` (Reanimated + GestureDetector) and the existing `Toggle` component. All three filter values persist via MMKV through the existing `usePreference` hook.

**Tech Stack:** React Native, `react-native-reanimated` 4.3.1, `react-native-gesture-handler` 2.31.1, `react-native-mmkv` (via existing `usePreference` hook), existing `Toggle` component.

> **Note:** No test suite is configured in this project (see CLAUDE.md). All verification is done by running the app and visually confirming behaviour. No commit steps are included.

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/features/home/HourRangeSlider.tsx` | Dual-thumb slider; exports `HourRangeSlider` and `formatHour` |
| Create | `src/features/home/FilterPanel.tsx` | Collapsible panel with slider + toggle |
| Modify | `src/features/home/HomeScreen.tsx` | Swap eye icon, add `filterOpen` state, read 3 prefs, wire `FilterPanel`, update `visibleSlots` |

---

## Task 1: HourRangeSlider component

**Files:**
- Create: `src/features/home/HourRangeSlider.tsx`

### What it does

A track spanning 24 hours (0 = midnight, 23 = 11 PM). Two thumb handles are absolutely positioned over the track. Each thumb has its own `PanGestureHandler`. Dragging updates shared values in real time; on release the thumb snaps to the nearest integer hour. The active fill between thumbs updates via `useAnimatedStyle`.

### Constants and helpers

- `THUMB_SIZE = 20` — diameter of each thumb circle
- `TRACK_HEIGHT = 4` — height of the slider track
- `TOTAL_HOURS = 23` — max value (slider range: 0–23)

### Props interface

```ts
interface HourRangeSliderProps {
  startHour: number;   // 0–22
  endHour: number;     // 1–23
  disabled?: boolean;  // disables both gestures when true
  onChange: (start: number, end: number) => void;
}
```

### Steps

- [ ] **Step 1: Create the file with helpers and constants**

```tsx
// src/features/home/HourRangeSlider.tsx
import { useState, useEffect } from 'react';
import { View, StyleSheet, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/use-theme';

const THUMB_SIZE = 20;
const TRACK_HEIGHT = 4;
const TOTAL_HOURS = 23;

export function formatHour(h: number): string {
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

interface HourRangeSliderProps {
  startHour: number;
  endHour: number;
  disabled?: boolean;
  onChange: (start: number, end: number) => void;
}
```

- [ ] **Step 2: Add the component body — shared values and layout capture**

```tsx
export function HourRangeSlider({
  startHour,
  endHour,
  disabled = false,
  onChange,
}: HourRangeSliderProps) {
  const theme = useTheme();

  // trackWidth is kept in both state (for JS useEffect deps) and shared value (for worklets)
  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthSv = useSharedValue(0);

  // leftXSv / rightXSv are the authoritative pixel positions for rendering
  const leftXSv = useSharedValue(0);
  const rightXSv = useSharedValue(0);

  // captured at gesture start to support incremental translation
  const leftStartX = useSharedValue(0);
  const rightStartX = useSharedValue(0);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidthSv.value = w;
    setTrackWidth(w);
  };

  // Sync pixel positions whenever props or trackWidth change.
  // Runs on the JS thread; safe to write shared values here.
  useEffect(() => {
    if (trackWidth === 0) return;
    leftXSv.value = (startHour / TOTAL_HOURS) * trackWidth;
    rightXSv.value = (endHour / TOTAL_HOURS) * trackWidth;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startHour, endHour, trackWidth]);
```

- [ ] **Step 3: Define the two pan gestures**

```tsx
  const leftGesture = Gesture.Pan()
    .enabled(!disabled)
    .onBegin(() => {
      leftStartX.value = leftXSv.value;
    })
    .onChange((e) => {
      const minGap = trackWidthSv.value / TOTAL_HOURS;
      leftXSv.value = Math.max(
        0,
        Math.min(leftStartX.value + e.translationX, rightXSv.value - minGap),
      );
    })
    .onEnd(() => {
      const tw = trackWidthSv.value;
      if (tw === 0) return;
      const currentEnd = Math.round((rightXSv.value / tw) * TOTAL_HOURS);
      const raw = Math.round((leftXSv.value / tw) * TOTAL_HOURS);
      const snapped = Math.max(0, Math.min(raw, currentEnd - 1));
      leftXSv.value = (snapped / TOTAL_HOURS) * tw;
      runOnJS(onChange)(snapped, currentEnd);
    });

  const rightGesture = Gesture.Pan()
    .enabled(!disabled)
    .onBegin(() => {
      rightStartX.value = rightXSv.value;
    })
    .onChange((e) => {
      const minGap = trackWidthSv.value / TOTAL_HOURS;
      rightXSv.value = Math.min(
        trackWidthSv.value,
        Math.max(rightStartX.value + e.translationX, leftXSv.value + minGap),
      );
    })
    .onEnd(() => {
      const tw = trackWidthSv.value;
      if (tw === 0) return;
      const currentStart = Math.round((leftXSv.value / tw) * TOTAL_HOURS);
      const raw = Math.round((rightXSv.value / tw) * TOTAL_HOURS);
      const snapped = Math.max(currentStart + 1, Math.min(raw, TOTAL_HOURS));
      rightXSv.value = (snapped / TOTAL_HOURS) * tw;
      runOnJS(onChange)(currentStart, snapped);
    });
```

- [ ] **Step 4: Define animated styles**

```tsx
  const leftThumbStyle = useAnimatedStyle(() => ({
    left: leftXSv.value - THUMB_SIZE / 2,
  }));

  const rightThumbStyle = useAnimatedStyle(() => ({
    left: rightXSv.value - THUMB_SIZE / 2,
  }));

  const fillStyle = useAnimatedStyle(() => ({
    left: leftXSv.value,
    width: Math.max(0, rightXSv.value - leftXSv.value),
  }));
```

- [ ] **Step 5: Render the track, fill, and thumbs**

```tsx
  const trackCenter = THUMB_SIZE / 2 - TRACK_HEIGHT / 2;

  return (
    <View
      style={styles.trackContainer}
      onLayout={handleTrackLayout}
    >
      {/* Inactive track */}
      <View
        style={[
          styles.track,
          { top: trackCenter, backgroundColor: theme.colors.surfaceHi2 },
        ]}
      />
      {/* Active fill */}
      <Animated.View
        style={[
          styles.fill,
          { top: trackCenter, backgroundColor: theme.accent },
          fillStyle,
        ]}
      />
      {/* Left thumb */}
      <GestureDetector gesture={leftGesture}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: theme.accent, borderColor: theme.colors.bg },
            leftThumbStyle,
          ]}
        />
      </GestureDetector>
      {/* Right thumb */}
      <GestureDetector gesture={rightGesture}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: theme.accent, borderColor: theme.colors.bg },
            rightThumbStyle,
          ]}
        />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  trackContainer: {
    height: THUMB_SIZE,
    position: 'relative',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
  },
  fill: {
    position: 'absolute',
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2,
  },
});
```

- [ ] **Step 6: Verify the file compiles**

Run: `pnpm run lint`

Expected: no errors in `HourRangeSlider.tsx`.

---

## Task 2: FilterPanel component

**Files:**
- Create: `src/features/home/FilterPanel.tsx`

### What it does

An animated container that slides open and shut (Reanimated height from `0` to `PANEL_HEIGHT`). Inside: the hour range label row, `HourRangeSlider`, a divider, and the `Toggle` for show-empty. When `showEmpty` is `false`, the slider section is dimmed (`opacity: 0.35`) and non-interactive (`pointerEvents="none"`).

### Steps

- [ ] **Step 1: Create the file with imports and types**

```tsx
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
import { HourRangeSlider, formatHour } from './HourRangeSlider';

interface FilterPanelProps {
  open: boolean;
  startHour: number;
  endHour: number;
  showEmpty: boolean;
  onHourRangeChange: (start: number, end: number) => void;
  onShowEmptyChange: (v: boolean) => void;
}
```

- [ ] **Step 2: Add the animated height logic**

`contentHeight` is measured from the inner content `View` via `onLayout`, so the animation always targets the real height regardless of font scaling or density. The outer animated container starts at `height: 0` and clips with `overflow: 'hidden'`.

```tsx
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
    overflow: 'hidden',
  }));
```

- [ ] **Step 3: Render the panel content**

```tsx
  return (
    <Animated.View style={[styles.outer, containerStyle]}>
      <View
        style={styles.inner}
        onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}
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
              <Text key={i} style={styles.axisLabel}>{lbl}</Text>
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
```

- [ ] **Step 4: Add styles**

```tsx
const createStyles = (C: ThemeColors) => StyleSheet.create({
  outer: {
    marginHorizontal: 16,
    marginBottom: 4,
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
```

- [ ] **Step 5: Verify the file compiles**

Run: `pnpm run lint`

Expected: no errors in `FilterPanel.tsx`.

---

## Task 3: Wire FilterPanel into HomeScreen

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

### Changes summary

1. Expand `usePreference` to read all three filter keys
2. Add `filterOpen` local state
3. Replace the eye/eyeOff `Pressable` with a filter icon button
4. Insert `<FilterPanel>` between the date nav row and the `<ScrollView>`
5. Update `visibleSlots` to apply the hour range filter

### Steps

- [ ] **Step 1: Expand the preference keys and derive filter values**

Find this block (around line 65):
```ts
const { prefs: slotPrefs, set: setSlotPref } = usePreference(['home-show-empty-slots']);
const showEmpty = Boolean(slotPrefs['home-show-empty-slots'] ?? true);
```

Replace with:
```ts
const { prefs: slotPrefs, set: setSlotPref } = usePreference([
  'home-show-empty-slots',
  'home-filter-start-hour',
  'home-filter-end-hour',
]);
const showEmpty = Boolean(slotPrefs['home-show-empty-slots'] ?? true);
const startHour = Number(slotPrefs['home-filter-start-hour'] ?? 0);
const endHour = Number(slotPrefs['home-filter-end-hour'] ?? 23);
```

- [ ] **Step 2: Add `filterOpen` state**

Directly after the `useState` calls (around line 68), add:
```ts
const [filterOpen, setFilterOpen] = useState(false);
```

- [ ] **Step 3: Add `isFilterActive` derived value**

After the `filterOpen` line:
```ts
const isFilterActive = startHour !== 0 || endHour !== 23 || !showEmpty;
```

- [ ] **Step 4: Update `visibleSlots` to apply the hour range**

Find the current `visibleSlots` line (around line 187):
```ts
const visibleSlots = showEmpty ? slots : slots.filter((s) => entryMap[s] !== undefined);
```

Replace with:
```ts
const visibleSlots = useMemo(() => {
  let filtered = slots.filter((s) => {
    const h = parseInt(s.slice(11, 13), 10);
    return h >= startHour && h <= endHour;
  });
  if (!showEmpty) {
    filtered = filtered.filter((s) => entryMap[s] !== undefined);
  }
  return filtered;
}, [slots, entryMap, startHour, endHour, showEmpty]);
```

- [ ] **Step 5: Replace the eye/eyeOff Pressable with the filter icon button**

Find (around line 207):
```tsx
<Pressable onPress={() => setSlotPref('home-show-empty-slots', !showEmpty)} style={styles.iconBtn}>
  <Icon
    name={showEmpty ? 'eye' : 'eyeOff'}
    size={20}
    color={showEmpty ? theme.accent : theme.colors.onVar}
  />
</Pressable>
```

Replace with:
```tsx
<Pressable onPress={() => setFilterOpen((o) => !o)} style={styles.iconBtn}>
  <Icon
    name="filter"
    size={20}
    color={isFilterActive ? theme.accent : theme.colors.onVar}
  />
</Pressable>
```

- [ ] **Step 6: Add FilterPanel import and insert it between date nav and ScrollView**

Add to imports at the top of the file:
```ts
import { FilterPanel } from './FilterPanel';
```

Then find the closing `</View>` of the `dateNav` View (around line 213) and insert `<FilterPanel>` immediately after:
```tsx
      </View>  {/* end of dateNav */}

      <FilterPanel
        open={filterOpen}
        startHour={startHour}
        endHour={endHour}
        showEmpty={showEmpty}
        onHourRangeChange={(start, end) => {
          setSlotPref('home-filter-start-hour', start);
          setSlotPref('home-filter-end-hour', end);
        }}
        onShowEmptyChange={(v) => setSlotPref('home-show-empty-slots', v)}
      />

      <ScrollView   {/* existing ScrollView */}
```

- [ ] **Step 7: Verify the file compiles**

Run: `pnpm run lint`

Expected: no errors in `HomeScreen.tsx`.

- [ ] **Step 8: Run the app and verify end-to-end behaviour**

Run: `pnpm run android`

Verify the following manually:
1. **Filter icon visible** in the date nav row (right side), in `onVar` colour when defaults (0–23, show empty on)
2. **Tap filter icon** → panel animates open below the date nav
3. **Tap filter icon again** → panel animates closed
4. **Drag left thumb** → start hour updates live; label row reflects new start hour; empty slots in the clipped range disappear
5. **Drag right thumb** → end hour updates live; slots after new end hour disappear
6. **Toggle "Show empty slots" off** → slider section dims; empty slots disappear; hour range label still shows current value
7. **With show-empty off, slider is non-interactive** — dragging thumbs does nothing
8. **Toggle "Show empty slots" back on** → slider re-activates; empty slots return within the current range
9. **Close the panel and reopen** → values are retained (MMKV persistence)
10. **Kill and relaunch the app** → filter values are still retained
11. **Filter icon turns accent** when any value is non-default; returns to `onVar` when all are default
