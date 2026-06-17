# Home Screen Slot Filter

**Date:** 2026-06-17
**Status:** Approved

## Overview

Replace the eye/eyeOff slot-visibility icon in the home screen date nav row with a filter panel. The filter gives users two controls: a dual-thumb hour range slider to restrict which hours are shown, and a toggle to hide empty slots. Settings persist across sessions via MMKV.

---

## 1. Trigger & Layout

The eye/eyeOff `Pressable` in the right side of the date nav row is replaced by a `filter` icon button (the `filter` icon already exists in `Icon.tsx`).

Tapping the filter icon toggles a collapsible panel that animates open/shut immediately below the date nav row, using a Reanimated height animation — the same library (`react-native-reanimated`) already used in `Sheet.tsx`.

**Panel open state:** Local component state (`filterOpen: boolean`) in `HomeScreen`. Not persisted — the panel always starts closed on mount.

**Filter icon color:**
- Accent color (`theme.accent`) when any value is non-default: `startHour !== 0`, `endHour !== 23`, or `showEmpty === false`
- `theme.colors.onVar` otherwise

This provides passive feedback that an active filter is in effect without requiring the user to open the panel.

---

## 2. Filter Panel Contents

Two controls inside the panel, separated by a divider:

### Hour Range Slider (top section)

- Label row: "Hour range" (left, bold, `onSurface`) and the current range formatted as e.g. "6 AM – 10 PM" (right, accent color)
- A dual-thumb slider spanning 24 hours: value 0 = midnight (12 AM), value 23 = 11 PM
- Thumbs snap to integer hours on release
- Minimum enforced gap between thumbs: 1 hour (left thumb cannot exceed `endHour - 1`; right thumb cannot go below `startHour + 1`)
- Hour axis labels below the track: "12 AM", "6 AM", "12 PM", "6 PM", "12 AM"
- When `showEmpty === false`: the entire slider section has `opacity: 0.35` and `pointerEvents="none"` — visually dimmed and non-interactive

### Show Empty Slots Toggle (bottom section)

- Row: label "Show empty slots" (left), a toggle switch (right)
- Toggle on = show empty slots; toggle off = hide them
- When toggled off, the slider section is disabled as described above

---

## 3. Persistence (MMKV)

All three filter values are read and written via the existing `usePreference` hook (`src/hooks/use-preference.ts`), which uses `react-native-mmkv` under the hood.

| Key | Type | Default |
|---|---|---|
| `home-show-empty-slots` | `boolean` | `true` (already in use) |
| `home-filter-start-hour` | `number` | `0` |
| `home-filter-end-hour` | `number` | `23` |

Values are written immediately on change (no debounce needed — MMKV writes are synchronous and fast). `filterOpen` is local state only.

---

## 4. Slot Filtering Logic

`visibleSlots` in `HomeScreen.tsx` is updated to apply both filters in sequence:

```
slots
  → keep slots where hour >= startHour && hour <= endHour
  → if !showEmpty: keep only slots that have an entry in entryMap
```

Hour is extracted from the slot ISO string: `parseInt(slot.slice(11, 13), 10)`.

Orphan slots (entries that exist outside the base 24-hour grid) pass through the hour filter by the same rule — their hour is extracted the same way.

---

## 5. New Components

### `src/features/home/HourRangeSlider.tsx`

Custom dual-thumb slider built with Reanimated + GestureDetector. No new dependency.

**Props:**
```ts
interface HourRangeSliderProps {
  startHour: number;          // 0–22
  endHour: number;            // 1–23
  disabled?: boolean;
  onChange: (start: number, end: number) => void;
}
```

**Implementation notes:**
- Track width measured with `onLayout`
- Two `GestureDetector` wrapping thumb `Animated.View` nodes, each with a `Pan` gesture
- Left thumb position = `(startHour / 23) * trackWidth`, right thumb = `(endHour / 23) * trackWidth`
- During drag: update a shared value; clamp to `[0, trackWidth]` and enforce the 1-hour min gap
- On gesture end: snap to nearest integer hour, call `onChange`
- Active fill rendered as a positioned `View` between the two thumb x-positions

### `src/features/home/FilterPanel.tsx`

Collapsible container housing the slider and toggle.

**Props:**
```ts
interface FilterPanelProps {
  open: boolean;
  startHour: number;
  endHour: number;
  showEmpty: boolean;
  onStartHourChange: (h: number) => void;
  onEndHourChange: (h: number) => void;
  onShowEmptyChange: (v: boolean) => void;
}
```

**Animation:** `useAnimatedStyle` drives `height` between `0` and a measured content height. Content is rendered off-screen first to measure, then animated in — same technique used in accordion patterns with Reanimated.

---

## 6. HomeScreen Changes

File: `src/features/home/HomeScreen.tsx`

1. Expand `usePreference` call to include all three keys:
   ```ts
   const { prefs, set } = usePreference([
     'home-show-empty-slots',
     'home-filter-start-hour',
     'home-filter-end-hour',
   ]);
   const showEmpty = Boolean(prefs['home-show-empty-slots'] ?? true);
   const startHour = Number(prefs['home-filter-start-hour'] ?? 0);
   const endHour = Number(prefs['home-filter-end-hour'] ?? 23);
   ```

2. Add `filterOpen` local state: `const [filterOpen, setFilterOpen] = useState(false)`

3. Replace the eye/eyeOff `Pressable` in the date nav row with:
   ```tsx
   <Pressable onPress={() => setFilterOpen((o) => !o)} style={styles.iconBtn}>
     <Icon
       name="filter"
       size={20}
       color={isFilterActive ? theme.accent : theme.colors.onVar}
     />
   </Pressable>
   ```
   Where `isFilterActive = startHour !== 0 || endHour !== 23 || !showEmpty`.

4. Insert `<FilterPanel>` between the date nav row and the `<ScrollView>`.

5. Update `visibleSlots`:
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

---

## 7. Files Summary

| Action | File |
|---|---|
| Create | `src/features/home/HourRangeSlider.tsx` |
| Create | `src/features/home/FilterPanel.tsx` |
| Modify | `src/features/home/HomeScreen.tsx` |
