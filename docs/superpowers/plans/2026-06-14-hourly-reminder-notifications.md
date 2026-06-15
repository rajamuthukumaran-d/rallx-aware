# Hourly Reminder Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add hourly local push notifications within a user-configurable time range that, when tapped, open the Home tab with the entry sheet pre-opened for the previous hour's slot.

**Architecture:** `expo-notifications` schedules local notifications 3 days ahead (max ~60 at a time). A `NotificationContext` bridges the tap listener in `_layout.tsx` to `HomeScreen`'s sheet state. Reminder settings persist to MMKV via the existing `usePreference` hook. No Firebase or remote server required — all scheduling is local.

**Tech Stack:** `expo-notifications` (new), `react-native-mmkv` (existing), `expo-router` (existing)

**Note:** This project has no test suite. TDD steps are replaced with runtime verification via the running app. Do not commit any changes unless explicitly asked.

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `app.json` | Modify | Add `expo-notifications` plugin + Android permissions |
| `src/notifications/NotificationContext.tsx` | Create | React context bridging notification tap → HomeScreen |
| `src/notifications/reminderService.ts` | Create | Permission request, schedule/cancel logic, message pool |
| `src/features/settings/ReminderSheet.tsx` | Modify | Replace single time wheel with FROM/TO range (hours + AM/PM) |
| `src/features/settings/SettingsScreen.tsx` | Modify | Move reminder state to MMKV; trigger reschedule on changes |
| `src/app/_layout.tsx` | Modify | Wrap with `NotificationProvider`; add `NotificationSetup` component |
| `src/features/home/HomeScreen.tsx` | Modify | Observe `pendingEntryTime` context; auto-open `NewEntrySheet` |

---

## Task 1: Install expo-notifications and configure app.json

**Files:**
- Run: terminal
- Modify: `app.json`

- [ ] **Step 1: Install the package**

```bash
pnpm exec expo install expo-notifications
```

Expected output: package added to `package.json` with an `~0.x.x` version matching SDK 56.

- [ ] **Step 2: Add plugin and permissions to `app.json`**

Open `app.json`. In the `"plugins"` array (currently has `"expo-router"`, `"expo-splash-screen"`, `"expo-sharing"`, `"expo-updates"`), add the `expo-notifications` entry. Also add `"permissions"` to the `"android"` block.

Full updated `app.json`:

```json
{
  "expo": {
    "name": "rallx-aware",
    "slug": "rallx-aware",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "rallxaware",
    "userInterfaceStyle": "automatic",
    "ios": {
      "icon": "./assets/expo.icon",
      "bundleIdentifier": "com.rallx.aware"
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false,
      "package": "com.rallx.aware",
      "permissions": [
        "SCHEDULE_EXACT_ALARM",
        "USE_EXACT_ALARM",
        "POST_NOTIFICATIONS",
        "RECEIVE_BOOT_COMPLETED"
      ]
    },
    "web": {
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "backgroundColor": "#208AEF",
          "android": {
            "image": "./assets/images/splash-icon.png",
            "imageWidth": 76
          }
        }
      ],
      "expo-sharing",
      "expo-updates",
      [
        "expo-notifications",
        {
          "icon": "./assets/images/icon.png",
          "color": "#ffffff",
          "androidMode": "default"
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    }
  }
}
```

- [ ] **Step 3: Verify TypeScript picks up the new package**

```bash
pnpm exec tsc --noEmit 2>&1 | head -20
```

Expected: no errors about `expo-notifications` being missing. Any other pre-existing errors are fine to ignore.

---

## Task 2: Create NotificationContext

**Files:**
- Create: `src/notifications/NotificationContext.tsx`

- [ ] **Step 1: Create the context file**

```tsx
import React, { createContext, useContext, useState } from 'react';

interface NotificationContextValue {
  pendingEntryTime: string | null;
  setPendingEntryTime: (t: string | null) => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  pendingEntryTime: null,
  setPendingEntryTime: () => {},
});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [pendingEntryTime, setPendingEntryTime] = useState<string | null>(null);
  return (
    <NotificationContext.Provider value={{ pendingEntryTime, setPendingEntryTime }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  return useContext(NotificationContext);
}
```

- [ ] **Step 2: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep NotificationContext
```

Expected: no output (no errors).

---

## Task 3: Create reminderService.ts

**Files:**
- Create: `src/notifications/reminderService.ts`

- [ ] **Step 1: Create the service file**

```ts
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatHour, slotLabel } from '@/utils/slotUtils';

// Show alerts when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface ReminderSettings {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
  repeat: string;
}

const MESSAGES = [
  {
    title: "Yes, it's me again 👋",
    body: "What went down {slot}? I'll keep asking. You know how this works.",
  },
  {
    title: 'Hourly interruption. You\'re welcome. 🙃',
    body: "What went down {slot}? Log it and I'll leave you alone. For an hour.",
  },
  {
    title: 'Breaking news: an hour passed 📰',
    body: 'Witnesses report you were busy {slot}. Care to confirm?',
  },
  {
    title: 'Your journal misses you 🥺',
    body: "It's been exactly one hour. What happened {slot}? Don't leave it on read.",
  },
  {
    title: "Not gonna lie, I'll keep showing up ⏰",
    body: '{slot} needs a log. Future you will be grateful. Present you — just do it.',
  },
  {
    title: 'Plot twist: you have to log this 📝',
    body: "{slot} just happened. I know. You know. Let's make it official.",
  },
  {
    title: "I'm not mad. Just logging. 😐",
    body: '{slot} went unwatched by your journal. That ends now.',
  },
  {
    title: 'This is your conscience speaking 🎙️',
    body: 'What exactly were you doing {slot}? Be honest. It\'s just us.',
  },
  {
    title: 'You thought this hour would go unnoticed 😏',
    body: "It didn't. Log {slot}. I've got nowhere else to be.",
  },
];

function to24h(h: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

function isAllowedDay(date: Date, repeat: string): boolean {
  const day = date.getDay(); // 0=Sun, 6=Sat
  if (repeat === 'Weekdays') return day >= 1 && day <= 5;
  if (repeat === 'Weekends') return day === 0 || day === 6;
  return true;
}

export async function requestPermissions(): Promise<void> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminder-channel', {
      name: 'Hourly Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
}

export async function scheduleReminders(settings: ReminderSettings): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  const start24 = to24h(settings.startH, settings.startAmpm);
  const end24 = to24h(settings.endH, settings.endAmpm);

  if (end24 <= start24) return;

  const now = new Date();

  for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);

    if (!isAllowedDay(day, settings.repeat)) continue;

    // Fires at (start24+1) through end24.
    // Fire at H logs the slot [H-1, H] (previous hour).
    for (let fireHour = start24 + 1; fireHour <= end24; fireHour++) {
      const fireTime = new Date(day);
      fireTime.setHours(fireHour, 0, 0, 0);

      if (fireTime <= now) continue;

      const entryHour = fireHour - 1;
      const y = day.getFullYear();
      const mo = String(day.getMonth() + 1).padStart(2, '0');
      const d = String(day.getDate()).padStart(2, '0');
      const entryTime = `${y}-${mo}-${d}T${String(entryHour).padStart(2, '0')}:00:00`;

      const slotText = `${formatHour(entryHour)}–${formatHour(fireHour)}`;
      const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)]!;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: msg.title,
          body: msg.body.replace('{slot}', slotText),
          data: { entryTime },
          ...(Platform.OS === 'android' && { channelId: 'reminder-channel' }),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireTime,
        },
      });
    }
  }
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
```

- [ ] **Step 2: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep reminderService
```

Expected: no output.

---

## Task 4: Update ReminderSheet to FROM/TO range UI

**Files:**
- Modify: `src/features/settings/ReminderSheet.tsx`

The current sheet has a single time wheel (H:M + AM/PM). Replace it with two `HourPicker` groups — FROM and TO — with hours only (no minutes). The existing `TimeColumn` component is reused. A `to24h` helper validates that end > start.

- [ ] **Step 1: Replace the entire file content**

```tsx
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export interface ReminderValue {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
  repeat: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  value: ReminderValue;
  onApply: (v: ReminderValue) => void;
}

function to24h(h: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [startH, setStartH] = useState(value.startH);
  const [startAmpm, setStartAmpm] = useState<'AM' | 'PM'>(value.startAmpm);
  const [endH, setEndH] = useState(value.endH);
  const [endAmpm, setEndAmpm] = useState<'AM' | 'PM'>(value.endAmpm);
  const [repeat, setRepeat] = useState(value.repeat);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open) {
      setStartH(value.startH);
      setStartAmpm(value.startAmpm);
      setEndH(value.endH);
      setEndAmpm(value.endAmpm);
      setRepeat(value.repeat);
    }
  }, [open]);

  const wrap = (v: number, lo: number, hi: number) => (v > hi ? lo : v < lo ? hi : v);
  const rangeError = to24h(endH, endAmpm) <= to24h(startH, startAmpm);

  return (
    <Sheet open={open} onClose={onClose} maxH={600}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={[cardStyle(theme), styles.timeWheel]}>
          <View style={styles.pickerGroup}>
            <Text style={[styles.rangeLabel, { color: theme.colors.onVar }]}>FROM</Text>
            <HourPicker
              h={startH}
              ampm={startAmpm}
              onH={(v) => setStartH(wrap(v, 1, 12))}
              onAmpm={setStartAmpm}
            />
          </View>

          <Icon name="chevR" size={22} color={theme.colors.onFaint} style={{ marginTop: 24 }} />

          <View style={styles.pickerGroup}>
            <Text style={[styles.rangeLabel, { color: theme.colors.onVar }]}>TO</Text>
            <HourPicker
              h={endH}
              ampm={endAmpm}
              onH={(v) => setEndH(wrap(v, 1, 12))}
              onAmpm={setEndAmpm}
            />
          </View>
        </View>

        {rangeError && (
          <Text style={styles.errorText}>End time must be after start time</Text>
        )}

        <Text style={styles.repeatLabel}>Repeat</Text>
        <View style={styles.repeatRow}>
          {['Every day', 'Weekdays', 'Weekends'].map((r) => (
            <Pressable
              key={r}
              onPress={() => setRepeat(r)}
              style={[
                styles.repeatBtn,
                {
                  borderColor: repeat === r ? theme.accent : theme.colors.outline,
                  backgroundColor: repeat === r ? theme.accentFaint : 'transparent',
                },
              ]}
            >
              <Text style={[styles.repeatTxt, { color: repeat === r ? theme.accent : theme.colors.onVar }]}>
                {r}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => {
            if (rangeError) return;
            onApply({ startH, startAmpm, endH, endAmpm, repeat });
            onClose();
          }}
          style={[styles.saveBtn, { backgroundColor: rangeError ? theme.colors.surfaceHi : theme.accent }]}
        >
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function HourPicker({
  h,
  ampm,
  onH,
  onAmpm,
}: {
  h: number;
  ampm: 'AM' | 'PM';
  onH: (h: number) => void;
  onAmpm: (ampm: 'AM' | 'PM') => void;
}) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <TimeColumn
        value={String(h).padStart(2, '0')}
        up={() => onH(h + 1)}
        down={() => onH(h - 1)}
        accent={theme.accent}
      />
      <View style={styles.ampmGroup}>
        {(['AM', 'PM'] as const).map((p) => (
          <Pressable
            key={p}
            onPress={() => onAmpm(p)}
            style={[
              styles.ampmBtn,
              { backgroundColor: ampm === p ? theme.accent : theme.colors.surfaceHi },
            ]}
          >
            <Text style={[styles.ampmTxt, { color: ampm === p ? '#fff' : theme.colors.onVar }]}>
              {p}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function TimeColumn({
  value,
  up,
  down,
  accent,
}: {
  value: string;
  up: () => void;
  down: () => void;
  accent: string;
}) {
  const styles = useStyles(createStyles);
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

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
    closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    timeWheel: {
      padding: 18,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'center',
      gap: 16,
      marginBottom: 10,
    },
    pickerGroup: { alignItems: 'center', gap: 6 },
    rangeLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
    timeVal: { fontSize: 40, fontWeight: '800', color: C.onSurface, lineHeight: 42 },
    ampmGroup: { flexDirection: 'row', gap: 6 },
    ampmBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
    ampmTxt: { fontSize: 13, fontWeight: '700' },
    errorText: { fontSize: 12.5, color: '#F45B8B', textAlign: 'center', marginBottom: 10 },
    repeatLabel: {
      fontSize: 12.5,
      fontWeight: '700',
      color: C.onVar,
      marginTop: 16,
      marginBottom: 10,
      letterSpacing: 0.2,
    },
    repeatRow: { flexDirection: 'row', gap: 8 },
    repeatBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
    repeatTxt: { fontSize: 12.5, fontWeight: '700' },
    saveBtn: { marginTop: 22, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
    saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
  });
```

- [ ] **Step 2: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep ReminderSheet
```

Expected: no output.

---

## Task 5: Update SettingsScreen for MMKV persistence and reschedule triggers

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

Move reminder state from local `useState` to MMKV. Call `scheduleReminders`/`cancelAllReminders` when settings change.

- [ ] **Step 1: Add imports for reminderService**

At the top of `src/features/settings/SettingsScreen.tsx`, add after the existing imports:

```tsx
import { scheduleReminders, cancelAllReminders } from '@/notifications/reminderService';
import type { ReminderSettings } from '@/notifications/reminderService';
```

- [ ] **Step 2: Replace reminder useState with MMKV prefs**

Find and remove these two lines:

```tsx
const [reminderOn, setReminderOn] = useState(true);
const [reminder, setReminder] = useState<ReminderValue>({ h: 8, m: 0, ampm: 'PM', repeat: 'Every day' });
```

Replace with (place after the existing `usePreference` call — or expand it):

```tsx
const { prefs: reminderPrefs, set: setReminderPref } = usePreference([
  'reminder_on',
  'reminder_start_h',
  'reminder_start_ampm',
  'reminder_end_h',
  'reminder_end_ampm',
  'reminder_repeat',
]);

const reminderOn = (reminderPrefs['reminder_on'] as boolean) ?? true;
const reminder: ReminderValue = {
  startH: (reminderPrefs['reminder_start_h'] as number) ?? 8,
  startAmpm: (reminderPrefs['reminder_start_ampm'] as 'AM' | 'PM') ?? 'AM',
  endH: (reminderPrefs['reminder_end_h'] as number) ?? 8,
  endAmpm: (reminderPrefs['reminder_end_ampm'] as 'AM' | 'PM') ?? 'PM',
  repeat: (reminderPrefs['reminder_repeat'] as string) ?? 'Every day',
};
```

- [ ] **Step 3: Replace the reminder toggle and apply handlers**

Find this line:

```tsx
<Toggle on={reminderOn} accent={theme.accent} onPress={() => setReminderOn(!reminderOn)} />
```

Replace with:

```tsx
<Toggle
  on={reminderOn}
  accent={theme.accent}
  onPress={() => {
    const next = !reminderOn;
    setReminderPref('reminder_on', next);
    if (next) {
      scheduleReminders(reminder as ReminderSettings).catch(console.error);
    } else {
      cancelAllReminders().catch(console.error);
    }
  }}
/>
```

Find the `ReminderSheet` usage near the bottom:

```tsx
<ReminderSheet open={reminderSheet} onClose={() => setReminderSheet(false)}
  value={reminder} onApply={setReminder} />
```

Replace with:

```tsx
<ReminderSheet
  open={reminderSheet}
  onClose={() => setReminderSheet(false)}
  value={reminder}
  onApply={(v) => {
    setReminderPref('reminder_start_h', v.startH);
    setReminderPref('reminder_start_ampm', v.startAmpm);
    setReminderPref('reminder_end_h', v.endH);
    setReminderPref('reminder_end_ampm', v.endAmpm);
    setReminderPref('reminder_repeat', v.repeat);
    if (reminderOn) {
      scheduleReminders(v as ReminderSettings).catch(console.error);
    }
  }}
/>
```

- [ ] **Step 4: Update the subtitle display**

Find:

```tsx
const fmtTime = `${reminder.h}:${String(reminder.m).padStart(2, '0')} ${reminder.ampm}`;
```

Replace with:

```tsx
const fmtTime = `${reminder.startH} ${reminder.startAmpm}–${reminder.endH} ${reminder.endAmpm}`;
```

- [ ] **Step 5: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep SettingsScreen
```

Expected: no output.

---

## Task 6: Update _layout.tsx with NotificationProvider and setup component

**Files:**
- Modify: `src/app/_layout.tsx`

Add `NotificationProvider` wrapping the app shell. Add a `NotificationSetup` component that requests permissions, schedules reminders on mount, and listens for notification taps.

- [ ] **Step 1: Add imports at the top of `_layout.tsx`**

First, update the existing React import line to include `useEffect`:

```tsx
import React, { useCallback, useEffect, useMemo } from 'react';
```

Then add these new imports after the existing import block:

```tsx
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { NotificationProvider, useNotification } from '@/notifications/NotificationContext';
import { requestPermissions, scheduleReminders } from '@/notifications/reminderService';
import { storage } from '@/storage';
```

- [ ] **Step 2: Add the NotificationSetup component**

Add this new component before the `RootLayout` export:

```tsx
function NotificationSetup() {
  const { setPendingEntryTime } = useNotification();
  const router = useRouter();

  useEffect(() => {
    requestPermissions();

    const on = storage.getString('reminder_on');
    const isOn = on === undefined ? true : JSON.parse(on) as boolean;
    if (isOn) {
      const startH = JSON.parse(storage.getString('reminder_start_h') ?? '8') as number;
      const startAmpm = (storage.getString('reminder_start_ampm') ?? 'AM') as 'AM' | 'PM';
      const endH = JSON.parse(storage.getString('reminder_end_h') ?? '8') as number;
      const endAmpm = (storage.getString('reminder_end_ampm') ?? 'PM') as 'AM' | 'PM';
      const repeat = storage.getString('reminder_repeat') ?? 'Every day';
      scheduleReminders({ startH, startAmpm, endH, endAmpm, repeat }).catch(console.error);
    }
  // Only run once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const entryTime = response.notification.request.content.data?.entryTime as string | undefined;
      if (!entryTime) return;
      router.replace('/');
      setPendingEntryTime(entryTime);
    });
    return () => sub.remove();
  }, [router, setPendingEntryTime]);

  return null;
}
```

- [ ] **Step 3: Wrap the render tree with NotificationProvider**

In `RootLayout`, find the existing return block:

```tsx
return (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <CategoryProvider>
          <EntryProvider>
            <AppShell />
          </EntryProvider>
        </CategoryProvider>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);
```

Replace with:

```tsx
return (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <NotificationProvider>
          <CategoryProvider>
            <EntryProvider>
              <NotificationSetup />
              <AppShell />
            </EntryProvider>
          </CategoryProvider>
        </NotificationProvider>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);
```

- [ ] **Step 4: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep _layout
```

Expected: no output.

---

## Task 7: Update HomeScreen to handle notification taps

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

When `pendingEntryTime` is set in the context (from a notification tap), navigate to the right date and open the entry sheet.

- [ ] **Step 1: Add imports**

At the top of `src/features/home/HomeScreen.tsx`, update the existing React import to include `useEffect`:

```tsx
import { useState, useEffect, useMemo, useCallback } from 'react';
```

Then add after the existing imports:

```tsx
import { useNotification } from '@/notifications/NotificationContext';
```

- [ ] **Step 2: Read context and add the handler effect**

Inside the `HomeScreen` function body, after the existing `useFocusEffect` call (around line 74), add:

```tsx
const { pendingEntryTime, setPendingEntryTime } = useNotification();

useEffect(() => {
  if (!pendingEntryTime) return;
  const notifDate = pendingEntryTime.slice(0, 10);
  const todayISO = localDateISO(new Date());
  const offset = daysBetween(todayISO, notifDate);
  setDayOffset(offset);
  openSheet(pendingEntryTime, entryMap[pendingEntryTime]);
  setPendingEntryTime(null);
// openSheet and entryMap are stable within a render; pendingEntryTime is the real trigger
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [pendingEntryTime]);
```

- [ ] **Step 3: Verify no TypeScript errors**

```bash
pnpm exec tsc --noEmit 2>&1 | grep HomeScreen
```

Expected: no output.

- [ ] **Step 4: Full TypeScript check across all changed files**

```bash
pnpm exec tsc --noEmit
```

Expected: zero errors. If errors appear, resolve them before continuing.

---

## Task 8: Native rebuild and verify

A native rebuild is required because `expo-notifications` adds native Android modules.

- [ ] **Step 1: Rebuild for Android**

```bash
pnpm run android
```

Expected: build succeeds, app launches on device/emulator.

- [ ] **Step 2: Verify Settings UI**

- Open **Settings** tab
- Tap **Reminder time** row
- Confirm the sheet shows two time wheels: **FROM** on the left, **TO** on the right, each with hour scroll + AM/PM buttons
- Set FROM = 9 AM, TO = 9 AM → confirm Save button is greyed out and error text appears
- Set FROM = 9 AM, TO = 5 PM → confirm Save is enabled and saves correctly
- Confirm the subtitle on the Settings row updates to `9 AM–5 PM · Every day`

- [ ] **Step 3: Verify permission prompt**

- On first launch, a notification permission dialog should appear
- On Android 13+, accept the permission

- [ ] **Step 4: Verify notifications are scheduled**

Run this in a JS console (Expo dev menu → JS Console) or add a temporary log in `scheduleReminders` to count scheduled notifications:

```bash
# In the Metro bundler console, after app launches, you should see no crashes.
# To manually verify, add a temporary console.log in scheduleReminders:
# console.log('Scheduled', count, 'notifications');
```

Alternatively, check via adb:
```bash
adb shell dumpsys alarm | grep com.rallx.aware | wc -l
```

Expected: a number matching roughly `(endH24 - startH24) × days_remaining_in_3day_window`.

- [ ] **Step 5: Verify notification tap opens the sheet**

- Schedule a test notification 1 minute from now by temporarily adding in `scheduleReminders`:

```ts
// Temporary test — remove after verification
const testTime = new Date(Date.now() + 60_000);
const testEntryHour = testTime.getHours() - 1;
const y = testTime.getFullYear();
const mo = String(testTime.getMonth() + 1).padStart(2, '0');
const d = String(testTime.getDate()).padStart(2, '0');
const testEntryTime = `${y}-${mo}-${d}T${String(testEntryHour).padStart(2, '0')}:00:00`;
await Notifications.scheduleNotificationAsync({
  content: {
    title: 'Test reminder',
    body: 'Tap me',
    data: { entryTime: testEntryTime },
    ...(Platform.OS === 'android' && { channelId: 'reminder-channel' }),
  },
  trigger: {
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date: testTime,
  },
});
```

- Wait 1 minute, tap the notification
- Confirm the app opens on the **Home** tab with `NewEntrySheet` visible showing the correct time slot
- Remove the temporary test code after verifying

---

## Spec Reference

Full design doc: `docs/superpowers/specs/2026-06-14-hourly-reminder-notifications-design.md`
