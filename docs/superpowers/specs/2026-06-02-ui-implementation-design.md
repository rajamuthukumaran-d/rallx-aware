# Rallx Aware — UI Implementation Design

**Date:** 2026-06-02  
**Source:** Claude Design handoff bundle (`Rallx Aware.html`)  
**Scope:** All 5 screens + 5 bottom sheets, mock data, no persistence layer  
**Styling:** NativeWind (Tailwind for React Native) + react-native-svg + victory-native  

---

## 1. Architecture

### 1.1 File Structure

```
src/
  app/
    _layout.tsx           # ThemeProvider + NativeTabs (5 tabs)
    index.tsx             # Home tab → re-exports HomeScreen
    stats.tsx             # Stats tab
    pomodoro.tsx          # Pomodoro tab
    calendar.tsx          # Calendar tab
    settings.tsx          # Settings tab
  features/
    home/
      HomeScreen.tsx      # Day view, entry cards, FAB
      EntryCard.tsx       # Single hourly entry card
      NewEntrySheet.tsx   # Bottom sheet: log a new entry
    stats/
      StatsScreen.tsx     # Donut + summary + table
    pomodoro/
      PomodoroScreen.tsx  # Timer ring + controls
      PomoSettingsSheet.tsx # Work/break/cycles steppers
      use-pomodoro.ts     # Timer hook
    calendar/
      CalendarScreen.tsx  # Month grid + summary
      DayDetailSheet.tsx  # Day's entries sheet
    settings/
      SettingsScreen.tsx  # All settings rows
      CategoryManageSheet.tsx # Rename/recolor/delete cats
      ReminderSheet.tsx   # Time picker + repeat period
  components/
    Icon.tsx              # SVG icons via react-native-svg
    CategoryChip.tsx      # Pill chip (selected/unselected, sm/md)
    ProdDots.tsx          # 5-dot productivity indicator
    RatioBar.tsx          # Read-only stacked proportion bar
    RatioEditor.tsx       # Draggable divider ratio editor
    ProgressRing.tsx      # SVG ring for Pomodoro
    Donut.tsx             # SVG donut chart for Stats
    Sheet.tsx             # Animated bottom sheet + backdrop
    ProdSlider.tsx        # Drag 1–5 productivity slider
    Stepper.tsx           # +/- numeric stepper
    Toggle.tsx            # On/off toggle switch
    Header.tsx            # Screen header (title, subtitle, action)
  constants/
    theme.ts              # Colors, accents, cardStyle(), dm()
  hooks/
    use-theme.ts          # ThemeContext consumer hook (existing)
  data/
    mock-data.ts          # Categories, entries, stats, calendar data
```

### 1.2 Navigation

Uses `expo-router` NativeTabs (`unstable_settings` pattern already present). `_layout.tsx` wraps everything in `ThemeContext.Provider` and renders 5 `NativeTabs.Screen` tabs.

| Tab | Route | Icon glyph |
|---|---|---|
| Home | `index` | home |
| Stats | `stats` | stats |
| Pomodoro | `pomodoro` | timer |
| Calendar | `calendar` | cal |
| Settings | `settings` | settings |

Tab bar: `bg #15171c`, top border `#262a31`, active pill `accent33`, active label bold white, inactive label `#a9adb8`.

---

## 2. Theme & Design Tokens

### 2.1 Colors (`src/constants/theme.ts`)

```ts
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
}

export const ACCENTS = ['#1A56DB', '#6D5BD0', '#0E8A8A', '#C2255C']
export const DEFAULT_ACCENT = '#1A56DB'
```

### 2.2 Utilities

```ts
// Card surface style based on cardStyle tweak
export function cardStyle(theme: Theme, extra?: object): ViewStyle
// density → { pad, gap, note, radius, rowGap }
export function dm(density: 'comfortable' | 'compact'): DensityMetrics
```

Card style variants:
- **filled**: bg `surfaceCon`, no border
- **outlined**: transparent bg, `1px solid outline`
- **elevated**: bg `surfaceLow`, shadow

### 2.3 Font

Inter via `@expo-google-fonts/inter`. Loaded in root `_layout.tsx` with `useFonts`.

### 2.4 NativeWind

`tailwind.config.js` extends theme with the C palette as custom colors. Used for utility classes where convenient; StyleSheet objects used for complex/dynamic styles.

---

## 3. Shared Components

### Icon (`src/components/Icon.tsx`)
React Native SVG paths matching the design's 17 glyphs. Props: `name`, `size`, `color`, `strokeWidth`. Uses `react-native-svg` `Svg` + `Path`.

### CategoryChip (`src/components/CategoryChip.tsx`)
- Props: `cat` (id) | `catObj` (direct), `size: 'sm'|'md'`, `selected`, `onPress`
- Unselected: `color22` bg, colored text/border
- Selected: solid color bg, dark text

### ProdDots (`src/components/ProdDots.tsx`)
- Props: `value: 1–5`, `accent`, `size?`
- 5 circles: filled = accent, empty = `surfaceHi2`

### RatioBar (`src/components/RatioBar.tsx`)
- Props: `acts: {cat, ratio}[]`, `height`, `radius?`
- Horizontal flex row, each segment = `ratio * 100%` width
- Shows `%` label inside segments ≥ 14%

### RatioEditor (`src/components/RatioEditor.tsx`)
- Same visual as RatioBar but interactive: draggable white dividers between segments
- Props: `acts`, `onChange(acts)`
- Uses `PanResponder` for drag (React Native equivalent of pointer events)
- MIN ratio per segment: 0.06

### ProgressRing (`src/components/ProgressRing.tsx`)
- SVG ring with track + progress arc
- Props: `progress 0–1`, `accent`, `size?`, `stroke?`, `children` (overlaid center content)
- Uses `react-native-svg` `Circle` with `strokeDashoffset`

### Donut (`src/components/Donut.tsx`)
- Props: `data: {cat, hours}[]`, `size?`, `thickness?`
- SVG circles with `strokeDasharray` segments, rotated −90°

### Sheet (`src/components/Sheet.tsx`)
- Props: `open`, `onClose`, `maxH?`, `children`
- Backdrop: dark overlay, tap to close
- Slide-up animation via `Animated.Value` (0→1 on open, reverse on close)
- Rounded top corners (28px), drag handle pill at top

### ProdSlider (`src/components/ProdSlider.tsx`)
- Horizontal track, accent fill, thumb circle
- PanResponder drag → rounds to 1–5
- 5 tick marks showing snap positions

### Stepper (`src/components/Stepper.tsx`)
- `−`/`+` buttons, center value display
- Props: `label`, `unit`, `value`, `setValue`, `min`, `max`, `step`, `accent`

### Toggle (`src/components/Toggle.tsx`)
- Animated pill switch
- Props: `on`, `accent`, `onPress`

### Header (`src/components/Header.tsx`)
- Props: `title`, `subtitle?`, `action?` (right-side node)
- Large bold title (26px, weight 800), small subtitle below

---

## 4. Mock Data (`src/data/mock-data.ts`)

```ts
export const CATEGORIES: Category[] = [
  { id: 'deep',   emoji: '💻', label: 'Deep Work',     color: '#5B8DEF' },
  { id: 'meet',   emoji: '🧑‍🤝‍🧑', label: 'Meetings',      color: '#C77DFF' },
  { id: 'email',  emoji: '📧', label: 'Email & Admin', color: '#F2A65A' },
  { id: 'review', emoji: '🔍', label: 'Code Review',   color: '#3DD6C4' },
  { id: 'learn',  emoji: '📚', label: 'Learning',      color: '#F45B8B' },
  { id: 'break',  emoji: '☕', label: 'Break',          color: '#9AA0AA' },
]

// CAT_PALETTE for new categories
export const CAT_PALETTE = ['#5B8DEF', '#C77DFF', '#F2A65A', '#3DD6C4', '#F45B8B', '#E8B84B', '#7C9EFF', '#52C77A', '#FF8A65']

export type Activity = { cat: string; ratio: number }
export type Entry = {
  start: string; end: string; ampm: string;
  prod: number; note: string; acts: Activity[]
}

export const TODAY_ENTRIES: Entry[] = [/* 7 entries: 8AM–3PM */]
export const WEEK_STATS: { cat: string; hours: number; avg: number }[] = [/* 6 rows */]
export const DAY_DATA: Record<number, number> = {/* June 2026 productivity avgs */}
export const DAY_ENTRIES: { default: DayEntry[] } = {/* sample day entries */}
```

---

## 5. Screen Specifications

### 5.1 Home Screen

**State:** `dayOffset` (int, 0 = today), `entrySheet` (slot string | null)

**Layout:**
1. `Header` — title "Aware", subtitle "Daily journal"
2. Date nav row: `IconBtn(chevL)` · centered date string + accent "Today" pill · `IconBtn(chevR)`
3. Scroll view: `TODAY_ENTRIES.map(EntryCard)` + dashed empty-slot button
4. FAB: bottom-right, 60×60, radius 20, accent bg, `+` icon, opens NewEntrySheet

**EntryCard:**
- Time slot (tabular nums) + ProdDots (right)
- Category chips (flex-wrap)
- RatioBar (only if `acts.length > 1`)
- Note text

**Empty slot button:**
- Dashed border, `+` circle (accent), slot label + "Nothing logged yet — tap to add"

### 5.2 Stats Screen

**State:** `range: 'today'|'week'|'month'`

**Layout:**
1. `Header` — title "Stats", subtitle "Insights"
2. Range toggle: 3-segment pill (Today / This Week / This Month)
3. Card: Donut (168px) + right-side legend (category name, %)
4. 2-column summary: avg productivity (value + green delta) | top category (emoji + label)
5. Breakdown table: 4-col grid (Category / Hours / % / Avg), alternating rows

### 5.3 Pomodoro Screen

**State:** from `usePomodoro()` hook

**Layout:**
1. `Header` — "Pomodoro", right action = settings `IconBtn`
2. Phase pill: "Work Session" or "Break" + cycle counter, pulsing dot when running
3. `ProgressRing` (252px) with MM:SS countdown + "remaining"/"paused" label
4. Controls: `RoundBtn(restart)` · large play/pause button (84px) · `RoundBtn(stop)`
5. Config card: timer icon, "25 min work · 5 min break", edit `IconBtn`

**`usePomodoro()` hook:** work/break/cycle state, 1-second interval, toggle/restart/stop/apply.

**PomoSettingsSheet:** 3 Steppers (Work 5–60 min / Break 1–30 min / Cycles 1–8) + Apply button.

### 5.4 Calendar Screen

**State:** current month (June 2026 hardcoded), `daySheet: {day, avg} | null`

**Layout:**
1. `Header` — "Calendar", subtitle "June 2026", action = chevL/R buttons
2. Summary card: Productive count · Low count · Streak (with flame icon)
3. Weekday header: M T W T F S S
4. 7-col day grid: each cell = day number + dot. Colors:
   - Today: accent fill + white dot + glow shadow
   - Productive (avg > 3): `greenDim` bg, green dot
   - Low (avg ≤ 3): `redDim` bg, red dot
   - No data (past): `surfaceLow` bg
   - Future: transparent, `onFaint` text, 40% opacity
5. Legend: Productive / Low / No data swatches

**DayDetailSheet:** date header + avg badge, list of day's entries (slot + chips + ratio bar + note).

### 5.5 Settings Screen

**State:** `cats`, `defaultCat`, `reminderOn`, `reminder: {h, m, ampm, repeat}`

**Layout (scrollable):**
1. Profile card: avatar initials "JM", name, email + journal streak
2. **Notifications** section: Daily reminder toggle · Reminder time row (→ ReminderSheet, disabled when off)
3. **Journaling** section: Manage categories row (→ CategoryManageSheet)
4. **Appearance** section: Theme row · Week starts on row (decorative)
5. **Data** section: Backup & sync row (decorative)

**CategoryManageSheet:**
- List of category rows: color dot (tap = cycle color) · emoji · inline-editable label · star (tap = set default) · trash (tap = delete)
- "Add category" dashed button at bottom

**ReminderSheet:**
- Time wheel: hour column (1–12) · colon · minute column (0–55 step 5) · AM/PM toggle
- Repeat selector: Every day / Weekdays / Weekends (3-button row)
- Save button

---

## 6. Dependencies to Install

```bash
pnpm add nativewind tailwindcss react-native-svg victory-native @expo-google-fonts/inter expo-font
pnpm add -D prettier
```

NativeWind v4 requires:
- `babel.config.js` — add `nativewind/babel` preset
- `tailwind.config.js` — content paths, custom theme colors
- `metro.config.js` — `withNativeWind` wrapper
- `global.css` — `@tailwind` directives, imported in `_layout.tsx`

---

## 7. Not In Scope (this pass)

- op-sqlite / MMKV (all data is mock)
- `@notifee/react-native` (notifications)
- Pomodoro Foreground Service
- iOS-specific layouts
- Dark/light theme switching (dark only)
- Export / import
- Real date navigation (dayOffset changes the label but not the entries)
