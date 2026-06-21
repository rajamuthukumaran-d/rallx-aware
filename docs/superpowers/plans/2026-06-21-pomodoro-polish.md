# Pomodoro Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an alpha badge to the Pomodoro header, hide the tab behind an Experimental toggle in Settings, show a first-time info dialog, and fix notification firing 5 seconds before the timer hits zero.

**Architecture:** Four independent changes wired together: a bug fix in the timer hook (wall-clock drift), a new shared dialog component, a Header prop extension, and preference-gated UI in both PomodoroScreen and SettingsScreen. The NavBar in `_layout.tsx` filters its tab list reactively from MMKV.

**Tech Stack:** React Native, Expo Router, react-native-mmkv (via `src/storage.ts`), expo-notifications, TypeScript.

## Global Constraints

- All imports use `@/` path alias resolving to `src/`.
- MMKV access goes through `storage` from `src/storage.ts` — never call `createMMKV()` directly.
- Preferences are stored as JSON-stringified values: `storage.set(key, JSON.stringify(value))`.
- `usePreference(keys)` from `src/hooks/use-preference.ts` returns `{ prefs, set }` — `set(key, value)` handles the JSON serialisation internally.
- All styles use `useStyles(createStyles)` + `ThemeColors` factory pattern (see `src/constants/theme.ts`).
- No test suite exists — manual verification via `pnpm run android`.
- Android-first target (API 26+). iOS is secondary.

---

## File Map

| Status | File | Change |
|---|---|---|
| Modify | `src/features/pomodoro/use-pomodoro.ts` | Fix interval tick — wall-clock recompute |
| Create | `src/features/pomodoro/PomoInfoDialog.tsx` | Shared info dialog component |
| Modify | `src/components/Header.tsx` | Add `titleAddon?: ReactNode` prop |
| Modify | `src/features/pomodoro/PomodoroScreen.tsx` | Alpha badge + intro dialog |
| Modify | `src/features/settings/SettingsScreen.tsx` | Experimental section + toggle |
| Modify | `src/app/_layout.tsx` | Filter Pomodoro tab button via pref |

---

### Task 1: Fix notification timing drift in `use-pomodoro.ts`

**Files:**
- Modify: `src/features/pomodoro/use-pomodoro.ts:130-144`

**Interfaces:**
- Consumes: `m.current.endTime` (number, ms epoch — already set by `doStart`)
- Produces: corrected `secondsLeft` state that stays in sync with wall clock

**Why:** `setInterval` in React Native's JS thread drifts a few ms per fire due to bridge overhead. Over 1 500 ticks (25-minute session) this accumulates to ~5 seconds — the notification fires at the precise `endTime` but the displayed counter still shows ~5. Fix: recompute `remaining` from `endTime` on every tick, matching the logic already used in the AppState foreground-sync handler.

- [ ] **Step 1: Open `src/features/pomodoro/use-pomodoro.ts` and locate the interval effect (lines 130–144)**

The block to replace looks like this:
```ts
// Interval tick — uses m.current as source of truth to avoid stale closures
useEffect(() => {
  if (!running) { stopInterval(); return; }
  intervalRef.current = setInterval(() => {
    if (m.current.secondsLeft > 1) {
      m.current.secondsLeft -= 1;
      setSecondsLeft(m.current.secondsLeft);
      return;
    }
    // Phase complete: stop ticking, cancel notification, advance phase (paused)
    stopInterval();
    cancelNotif();
    doAdvancePhase();
  }, 1000);
  return stopInterval;
}, [running, stopInterval, cancelNotif, doAdvancePhase]);
```

- [ ] **Step 2: Replace with wall-clock-based recompute**

```ts
// Interval tick — recomputes remaining from endTime on each fire to eliminate
// JS thread drift that would otherwise cause a ~5s gap before the notification.
useEffect(() => {
  if (!running) { stopInterval(); return; }
  intervalRef.current = setInterval(() => {
    const remaining = Math.floor((m.current.endTime - Date.now()) / 1000);
    if (remaining > 0) {
      m.current.secondsLeft = remaining;
      setSecondsLeft(remaining);
      return;
    }
    // Phase complete: stop ticking, cancel notification, advance phase (paused)
    stopInterval();
    cancelNotif();
    doAdvancePhase();
  }, 1000);
  return stopInterval;
}, [running, stopInterval, cancelNotif, doAdvancePhase]);
```

- [ ] **Step 3: Verify manually**

Run `pnpm run android`. Start a Pomodoro session. Watch the timer reach 0:01 then 0:00 — the notification should fire at the exact moment the timer reaches 0:00 (±1 second, not ±5). No other timer behaviour should change.

- [ ] **Step 4: Commit**

```bash
git add src/features/pomodoro/use-pomodoro.ts
git commit -m "fix(pomodoro): eliminate notification/timer drift by recomputing remaining from endTime"
```

---

### Task 2: Create `PomoInfoDialog` shared component

**Files:**
- Create: `src/features/pomodoro/PomoInfoDialog.tsx`

**Interfaces:**
- Produces:
  ```ts
  export function PomoInfoDialog(props: { visible: boolean; onDismiss: () => void }): JSX.Element
  ```
- Callers (Tasks 4 and 5) are responsible for setting `pomo_intro_seen` on dismiss.

- [ ] **Step 1: Create `src/features/pomodoro/PomoInfoDialog.tsx` with the full content below**

```tsx
import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';

interface PomoInfoDialogProps {
  visible: boolean;
  onDismiss: () => void;
}

export function PomoInfoDialog({ visible, onDismiss }: PomoInfoDialogProps) {
  const styles = useStyles(createStyles);
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Heads up — this is experimental</Text>
          <Text style={styles.body}>
            The Pomodoro timer is in alpha. It uses a scheduled system notification
            to alert you when a session ends, instead of a persistent foreground
            service — so it uses far fewer resources.
          </Text>
          <Text style={[styles.body, { marginTop: 12 }]}>
            On Android, if there's already a Rallx notification visible in your
            notification drawer, the OS may suppress the alert sound for new ones.{' '}
            <Text style={[styles.body, styles.bold]}>
              Clear existing Rallx notifications before starting a session
            </Text>
            {' '}if you want to hear the alarm.
          </Text>
          <Pressable
            onPress={onDismiss}
            style={[styles.btn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.btnText}>Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    card: {
      backgroundColor: C.surface,
      borderRadius: 20,
      padding: 24,
      width: '100%',
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: C.onSurface,
      marginBottom: 14,
    },
    body: {
      fontSize: 14,
      color: C.onVar,
      lineHeight: 21,
    },
    bold: {
      fontWeight: '700',
      color: C.onSurface,
    },
    btn: {
      marginTop: 22,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
    },
    btnText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#fff',
    },
  });
```

- [ ] **Step 2: Verify manually**

No standalone way to render it yet — verification happens in Task 4. Skip to commit.

- [ ] **Step 3: Commit**

```bash
git add src/features/pomodoro/PomoInfoDialog.tsx
git commit -m "feat(pomodoro): add PomoInfoDialog shared component"
```

---

### Task 3: Add `titleAddon` prop to `Header`

**Files:**
- Modify: `src/components/Header.tsx`

**Interfaces:**
- Produces updated `Header` signature:
  ```ts
  export function Header(props: {
    title: string;
    subtitle?: string;
    action?: React.ReactNode;
    titleAddon?: React.ReactNode;   // ← new
  }): JSX.Element
  ```

- [ ] **Step 1: Open `src/components/Header.tsx` — the full current content is:**

```tsx
import { ThemeColors } from "@/constants/theme";
import { useStyles } from "@/hooks/use-theme";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function Header({ title, subtitle, action }: HeaderProps) {
  const styles = useStyles(createStyles);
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

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: Platform.OS === "ios" ? 0 : 10,
      paddingBottom: 8,
    },
    title: {
      fontSize: 26,
      fontWeight: "800",
      letterSpacing: -0.5,
      color: C.onSurface,
    },
    subtitle: {
      fontSize: 12.5,
      color: C.onVar,
      fontWeight: "500",
      marginTop: 1,
    },
  });
```

- [ ] **Step 2: Replace the entire file with the updated version below**

```tsx
import { ThemeColors } from "@/constants/theme";
import { useStyles } from "@/hooks/use-theme";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  titleAddon?: React.ReactNode;
}

export function Header({ title, subtitle, action, titleAddon }: HeaderProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.row}>
      <View>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {titleAddon}
        </View>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: Platform.OS === "ios" ? 0 : 10,
      paddingBottom: 8,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    title: {
      fontSize: 26,
      fontWeight: "800",
      letterSpacing: -0.5,
      color: C.onSurface,
    },
    subtitle: {
      fontSize: 12.5,
      color: C.onVar,
      fontWeight: "500",
      marginTop: 1,
    },
  });
```

- [ ] **Step 3: Verify no regressions**

Run `pnpm run android`. Check Home, Stats, Calendar, Settings headers — all should look identical to before (no `titleAddon` passed = no visual change).

- [ ] **Step 4: Commit**

```bash
git add src/components/Header.tsx
git commit -m "feat(header): add titleAddon prop for inline content next to title"
```

---

### Task 4: Wire alpha badge and intro dialog into `PomodoroScreen`

**Files:**
- Modify: `src/features/pomodoro/PomodoroScreen.tsx`

**Interfaces:**
- Consumes:
  - `PomoInfoDialog` from `./PomoInfoDialog` (Task 2)
  - `Header` with `titleAddon` prop (Task 3)
  - `storage` from `@/storage`
- MMKV key written: `pomo_intro_seen` (JSON-stringified boolean)

**Behaviour:**
- On mount: if `pomo_intro_seen` is not `true`, show dialog. Dismiss → sets `pomo_intro_seen = true`.
- Alpha badge tap: always shows dialog. Dismiss → sets `pomo_intro_seen = true` (idempotent).

- [ ] **Step 1: Replace the full content of `src/features/pomodoro/PomodoroScreen.tsx`**

```tsx
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Header } from '@/components/Header';
import { Icon, IconName } from '@/components/Icon';
import { ProgressRing } from '@/components/ProgressRing';
import { PomoSettingsSheet } from './PomoSettingsSheet';
import { PomoInfoDialog } from './PomoInfoDialog';
import { usePomodoro } from './use-pomodoro';
import { cardStyle, BottomTabInset, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { storage } from '@/storage';

export function PomodoroScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const timer = usePomodoro();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);

  const { secondsLeft, total, running, cycle, totalCycles, phase, toggle, restart, stop } = timer;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const progress = 1 - secondsLeft / total;
  const isBreak = phase === 'break';
  const ringColor = isBreak ? theme.colors.green : theme.accent;

  useEffect(() => {
    const raw = storage.getString('pomo_intro_seen');
    const seen = raw !== undefined && (JSON.parse(raw) as boolean) === true;
    if (!seen) setIntroVisible(true);
  }, []);

  const handleIntroDismiss = () => {
    storage.set('pomo_intro_seen', JSON.stringify(true));
    setIntroVisible(false);
  };

  const alphaBadge = (
    <Pressable onPress={() => setIntroVisible(true)} style={styles.alphaBadge}>
      <Text style={styles.alphaBadgeText}>alpha</Text>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <Header
        title="Pomodoro"
        titleAddon={alphaBadge}
        action={
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="settings" size={22} color={theme.colors.onVar} />
          </Pressable>
        }
      />
      <View style={styles.body}>
        <View style={[styles.phasePill, { backgroundColor: isBreak ? theme.colors.greenDim : theme.accentFaint }]}>
          <View style={[styles.pulseDot, { backgroundColor: isBreak ? theme.colors.green : theme.accent }]} />
          <Text style={[styles.phaseText, { color: isBreak ? theme.colors.green : theme.accent }]}>
            {isBreak ? 'Break' : 'Work Session'} — Cycle {cycle} of {totalCycles}
          </Text>
        </View>

        <ProgressRing progress={progress} accent={ringColor} size={252} stroke={15}>
          <Text style={styles.countdown}>{mm}:{ss}</Text>
          <Text style={styles.status}>{running ? 'remaining' : 'paused'}</Text>
        </ProgressRing>

        <View style={styles.controls}>
          <RoundBtn icon="restart" label="Restart" onPress={restart} />
          <Pressable onPress={toggle}
            style={[styles.playBtn, { backgroundColor: ringColor }]}>
            <Icon name={running ? 'pause' : 'play'} size={34} color="#fff" />
          </Pressable>
          <RoundBtn icon="stop" label="Stop" onPress={stop} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: BottomTabInset + 24 }}>
        <View style={[cardStyle(theme), styles.configCard]}>
          <View style={[styles.configIcon, { backgroundColor: theme.accentFaint }]}>
            <Icon name="timer" size={22} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.configLabel}>Current preset</Text>
            <Text style={styles.configVal}>{timer.config.work} min work · {timer.config.brk} min break</Text>
          </View>
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.iconBtn}>
            <Icon name="edit" size={20} color={theme.colors.onVar} />
          </Pressable>
        </View>
      </View>
      <PomoSettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)}
        config={timer.config} onApply={timer.apply} />
      <PomoInfoDialog visible={introVisible} onDismiss={handleIntroDismiss} />
    </View>
  );
}

function RoundBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={styles.roundBtn}>
      <View style={styles.roundBtnCircle}>
        <Icon name={icon} size={22} color={theme.colors.onSurface} />
      </View>
      <Text style={styles.roundBtnLabel}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  alphaBadge: { backgroundColor: '#F59E0B', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  alphaBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff', textTransform: 'uppercase', letterSpacing: 0.5 },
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

- [ ] **Step 2: Verify manually**

Run `pnpm run android`. Navigate to the Pomodoro tab.
- On first visit (fresh install or after clearing `pomo_intro_seen` from storage): dialog appears immediately.
- Tap "Got it" → dialog dismisses. Return to home and back to Pomodoro — dialog does NOT reappear.
- Tap the amber "ALPHA" badge in the header → dialog opens again.
- Tap "Got it" again → dismisses.

- [ ] **Step 3: Commit**

```bash
git add src/features/pomodoro/PomodoroScreen.tsx
git commit -m "feat(pomodoro): add alpha badge and first-time info dialog"
```

---

### Task 5: Experimental toggle in `SettingsScreen`

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

**Interfaces:**
- Consumes:
  - `PomoInfoDialog` from `@/features/pomodoro/PomoInfoDialog` (Task 2)
  - `usePreference` keys: `pomo_enabled` (boolean), `pomo_intro_seen` (boolean)
- MMKV keys written: `pomo_enabled`, `pomo_intro_seen`

**Behaviour:**
- Toggling Pomodoro ON when `pomo_intro_seen` is falsy → shows dialog, sets `pomo_intro_seen = true` on dismiss.
- Toggling Pomodoro OFF → no dialog.

- [ ] **Step 1: Add import for `PomoInfoDialog`**

In `src/features/settings/SettingsScreen.tsx`, add this import after the existing feature imports (around line 13):

```ts
import { PomoInfoDialog } from '@/features/pomodoro/PomoInfoDialog';
```

- [ ] **Step 2: Extend the preference subscription**

Find the existing `usePreference` call for `prefs`/`set` (line 50):
```ts
const { prefs, set } = usePreference(['theme_colorScheme', 'theme_accent', 'theme_systemAccent', 'theme_weekStart']);
```

Replace it with:
```ts
const { prefs, set } = usePreference(['theme_colorScheme', 'theme_accent', 'theme_systemAccent', 'theme_weekStart', 'pomo_enabled', 'pomo_intro_seen']);
```

- [ ] **Step 3: Derive the two Pomodoro preference values and add dialog state**

After the existing `const weekStartsOn = ...` line (currently line 51), add:

```ts
const pomoEnabled = (prefs['pomo_enabled'] as boolean) ?? false;
const pomoIntroSeen = (prefs['pomo_intro_seen'] as boolean) ?? false;
const [pomoIntroVisible, setPomoIntroVisible] = useState(false);
```

- [ ] **Step 4: Add the Experimental section to the JSX**

In the `<ScrollView>`, add the Experimental section immediately before the existing `<SectionLabel accent={theme.accent}>Data</SectionLabel>` block:

```tsx
<SectionLabel accent={theme.accent}>Experimental</SectionLabel>
<View style={[cardStyle(theme), styles.row]}>
  <RowText label="Pomodoro timer" sub={pomoEnabled ? 'On' : 'Off'} />
  <Toggle
    on={pomoEnabled}
    accent={theme.accent}
    onPress={() => {
      const next = !pomoEnabled;
      set('pomo_enabled', next);
      if (next && !pomoIntroSeen) {
        setPomoIntroVisible(true);
      }
    }}
  />
</View>
```

- [ ] **Step 5: Mount `PomoInfoDialog` from SettingsScreen**

At the bottom of the return statement, add the dialog alongside the other sheets (before the closing `</View>`):

```tsx
<PomoInfoDialog
  visible={pomoIntroVisible}
  onDismiss={() => {
    set('pomo_intro_seen', true);
    setPomoIntroVisible(false);
  }}
/>
```

- [ ] **Step 6: Verify manually**

Run `pnpm run android`. Go to Settings.
- Scroll to the bottom — "Experimental" section appears above "Data".
- Toggle "Pomodoro timer" ON for the first time (or after clearing `pomo_intro_seen`): dialog appears. Tap "Got it" → dismiss. Toggle shows On.
- Toggle OFF then ON again: dialog does NOT reappear (because `pomo_intro_seen` is now true).

- [ ] **Step 7: Commit**

```bash
git add src/features/settings/SettingsScreen.tsx
git commit -m "feat(settings): add Experimental section with Pomodoro timer toggle"
```

---

### Task 6: Hide Pomodoro tab button in NavBar based on `pomo_enabled`

**Files:**
- Modify: `src/app/_layout.tsx`

**Interfaces:**
- Consumes: `usePreference(['pomo_enabled'])` — reactive read of the MMKV key set by Task 5
- No new keys written

**Behaviour:**
- `pomo_enabled = false` (default) → Pomodoro tab button is not rendered in the NavBar.
- `pomo_enabled = true` → Pomodoro tab button renders normally.
- The `<Tabs.Screen name="pomodoro" />` registration stays in place — only the button is hidden.
- Active-tab highlighting uses the original TABS array index (not the filtered index) so Calendar doesn't light up when on Pomodoro.

- [ ] **Step 1: Import `usePreference` in `_layout.tsx`**

`usePreference` is already imported (it's used by `RootLayout`). Confirm the import exists at the top of the file:

```ts
import { usePreference } from '@/hooks/use-preference';
```

If missing, add it.

- [ ] **Step 2: Update the `NavBar` function**

Find the current `NavBar` function (starts around line 49):

```tsx
function NavBar({ state, navigation }: NavBarProps) {
  const navStyles = useStyles(createNavStyles);
  const theme = useTheme();

  return (
    <View style={navStyles.bar}>
      {TABS.map((tab, i) => {
        const on = state.index === i;
        return (
          <Pressable key={tab.name} style={navStyles.tab}
            onPress={() => navigation.navigate(tab.name)}>
            <View style={[navStyles.pill, on && { backgroundColor: theme.accentBg }]}>
              <Icon name={tab.icon} size={23} color={on ? '#fff' : theme.colors.onVar} strokeWidth={on ? 2.3 : 2} />
            </View>
            <Text style={[navStyles.label, { color: on ? theme.colors.onSurface : theme.colors.onVar, fontWeight: on ? '700' : '500' }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

Replace with:

```tsx
function NavBar({ state, navigation }: NavBarProps) {
  const navStyles = useStyles(createNavStyles);
  const theme = useTheme();
  const { prefs } = usePreference(['pomo_enabled']);
  const pomoEnabled = (prefs['pomo_enabled'] as boolean) ?? false;

  const visibleTabs = TABS.filter((tab) => tab.name !== 'pomodoro' || pomoEnabled);

  return (
    <View style={navStyles.bar}>
      {visibleTabs.map((tab) => {
        // Use original TABS index so active highlight matches the real route index.
        const originalIndex = TABS.findIndex((t) => t.name === tab.name);
        const on = state.index === originalIndex;
        return (
          <Pressable key={tab.name} style={navStyles.tab}
            onPress={() => navigation.navigate(tab.name)}>
            <View style={[navStyles.pill, on && { backgroundColor: theme.accentBg }]}>
              <Icon name={tab.icon} size={23} color={on ? '#fff' : theme.colors.onVar} strokeWidth={on ? 2.3 : 2} />
            </View>
            <Text style={[navStyles.label, { color: on ? theme.colors.onSurface : theme.colors.onVar, fontWeight: on ? '700' : '500' }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

- [ ] **Step 3: Verify manually**

Run `pnpm run android`.

**Default state (pomo_enabled not set):**
- Bottom nav shows 4 tabs: Home, Stats, Calendar, Settings. No Pomodoro.
- All 4 tabs navigate correctly and their labels highlight properly.

**After enabling in Settings:**
- Go to Settings → Experimental → toggle Pomodoro timer ON.
- Bottom nav now shows 5 tabs including Pomodoro.
- Tap Pomodoro tab → navigates correctly, label highlights.
- Toggle it OFF in Settings → Pomodoro tab disappears from nav again.

- [ ] **Step 4: Commit**

```bash
git add src/app/_layout.tsx
git commit -m "feat(nav): hide Pomodoro tab button behind pomo_enabled preference"
```

---

## Self-Review Checklist

- **Spec §1 (Alpha badge):** Task 3 adds `titleAddon`, Task 4 passes the amber pill badge with tap handler. ✓
- **Spec §2 (Hide tab + toggle):** Task 5 adds the Experimental toggle in Settings; Task 6 filters NavBar. Default `pomo_enabled = false` so tab is hidden out of the box. ✓
- **Spec §3 (Info dialog):** Task 2 creates `PomoInfoDialog`; Task 4 shows it on mount + badge tap; Task 5 shows it on first enable. MMKV key `pomo_intro_seen` set on dismiss in both callers. ✓
- **Spec §4 (Timing fix):** Task 1 replaces accumulating decrement with wall-clock recompute. ✓
- **New file `PomoInfoDialog.tsx` in Files Touched table:** Covered by Task 2. ✓
- **No placeholders:** All steps contain complete code. ✓
- **Type consistency:** `PomoInfoDialog` props `{ visible: boolean; onDismiss: () => void }` used identically in Tasks 4 and 5. `titleAddon?: React.ReactNode` in Header used correctly in Task 4. `TABS.findIndex` used in Task 6 to match original index. ✓
- **Edge case — badge tap after `pomo_intro_seen = true`:** Task 4 always calls `setIntroVisible(true)` on badge press; `handleIntroDismiss` always sets `pomo_intro_seen = true` (idempotent). ✓
- **Edge case — NavBar active highlight when Pomodoro is hidden:** Task 6 uses `TABS.findIndex` not the filtered index. ✓
