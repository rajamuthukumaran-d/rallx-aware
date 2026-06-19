# Reminder Slider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dual spin-box hour pickers in `ReminderSheet` with the existing `HourRangeSlider` and migrate the reminder data model from 12h+AM/PM to 24h integers.

**Architecture:** Move `HourRangeSlider` to `src/components/` so it is shared. Update `ReminderSettings` in `reminderService.ts` and `ReminderValue` in `ReminderSheet.tsx` to use `{startHour, endHour}` (0–23). Thread the new types through `SettingsScreen.tsx` and `_layout.tsx`.

**Tech Stack:** React Native, Expo Router, react-native-reanimated, react-native-gesture-handler, MMKV (via `@/storage`)

## Global Constraints

- No git commits at any step (user instruction).
- No test suite is configured — verification is done by running the app with `pnpm run android` and manually testing the settings sheet.
- All imports use the `@/` alias (`@/components/...`, `@/features/...`, etc.).
- Use `pnpm`, not npm or yarn.

---

### Task 1: Move HourRangeSlider to components/

**Files:**
- Create: `src/components/HourRangeSlider.tsx` (moved from `src/features/home/HourRangeSlider.tsx`)
- Modify: `src/features/home/FilterPanel.tsx` (update import path)
- Delete: `src/features/home/HourRangeSlider.tsx`

**Interfaces:**
- Produces: `HourRangeSlider`, `formatHour` exported from `@/components/HourRangeSlider`

- [ ] **Step 1: Copy the file to components/**

Copy the entire contents of `src/features/home/HourRangeSlider.tsx` verbatim to `src/components/HourRangeSlider.tsx`. No code changes — just the file move.

- [ ] **Step 2: Update FilterPanel.tsx import**

In `src/features/home/FilterPanel.tsx` line 13, change:
```ts
import { HourRangeSlider, formatHour } from './HourRangeSlider';
```
to:
```ts
import { HourRangeSlider, formatHour } from '@/components/HourRangeSlider';
```

- [ ] **Step 3: Delete the old file**

Delete `src/features/home/HourRangeSlider.tsx`.

- [ ] **Step 4: Verify FilterPanel still renders**

Run `pnpm run android`. Open the Home tab, tap the filter icon, confirm the hour range slider still appears and is draggable.

---

### Task 2: Update reminderService.ts

**Files:**
- Modify: `src/notifications/reminderService.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks
- Produces: `ReminderSettings { startHour: number; endHour: number; repeat: 'Every day' | 'Weekdays' | 'Weekends' }`, `scheduleReminders(settings: ReminderSettings): Promise<void>`

- [ ] **Step 1: Update the import — drop `to24h`**

In `src/notifications/reminderService.ts` line 3, change:
```ts
import { formatHour, localDateISO, to24h } from '@/utils/slotUtils';
```
to:
```ts
import { formatHour, localDateISO } from '@/utils/slotUtils';
```

- [ ] **Step 2: Replace the ReminderSettings interface**

Replace lines 18–24:
```ts
export interface ReminderSettings {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
  repeat: 'Every day' | 'Weekdays' | 'Weekends';
}
```
with:
```ts
export interface ReminderSettings {
  startHour: number;
  endHour: number;
  repeat: 'Every day' | 'Weekdays' | 'Weekends';
}
```

- [ ] **Step 3: Update scheduleReminders body**

Replace lines 98–100:
```ts
  const start24 = to24h(settings.startH, settings.startAmpm);
  const end24 = to24h(settings.endH, settings.endAmpm);
  if (end24 <= start24) return;
```
with:
```ts
  const start24 = settings.startHour;
  const end24 = settings.endHour;
  if (end24 <= start24) return;
```

---

### Task 3: Rewrite ReminderSheet.tsx

**Files:**
- Modify: `src/features/settings/ReminderSheet.tsx`

**Interfaces:**
- Consumes: `HourRangeSlider`, `formatHour` from `@/components/HourRangeSlider` (Task 1)
- Produces: `ReminderValue { startHour: number; endHour: number; repeat: string }`, `ReminderSheet` component

- [ ] **Step 1: Replace the entire file contents**

Replace `src/features/settings/ReminderSheet.tsx` with:

```tsx
import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { HourRangeSlider, formatHour } from '@/components/HourRangeSlider';
import { cardStyle, ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export interface ReminderValue {
  startHour: number;
  endHour: number;
  repeat: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  value: ReminderValue;
  onApply: (v: ReminderValue) => void;
}

export function ReminderSheet({ open, onClose, value, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [startHour, setStartHour] = useState(value.startHour);
  const [endHour, setEndHour] = useState(value.endHour);
  const [repeat, setRepeat] = useState(value.repeat);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setStartHour(value.startHour);
      setEndHour(value.endHour);
      setRepeat(value.repeat);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} maxH={420}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Reminder time</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={[cardStyle(theme), styles.sliderCard]}>
          <Text style={[styles.rangeValue, { color: theme.accent }]}>
            {formatHour(startHour)} → {formatHour(endHour)}
          </Text>
          <HourRangeSlider
            startHour={startHour}
            endHour={endHour}
            onChange={(s, e) => { setStartHour(s); setEndHour(e); }}
          />
          <View style={styles.axisRow}>
            <Text style={[styles.axisLabel, { color: theme.colors.onFaint }]}>12 AM</Text>
            <Text style={[styles.axisLabel, { color: theme.colors.onFaint }]}>11 PM</Text>
          </View>
        </View>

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
            onApply({ startHour, endHour, repeat });
            onClose();
          }}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}
        >
          <Text style={styles.saveTxt}>Save</Text>
        </Pressable>
      </View>
    </Sheet>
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
    sliderCard: {
      padding: 18,
      marginBottom: 10,
    },
    rangeValue: {
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 14,
    },
    axisRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
    },
    axisLabel: { fontSize: 10 },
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

---

### Task 4: Update SettingsScreen.tsx

**Files:**
- Modify: `src/features/settings/SettingsScreen.tsx`

**Interfaces:**
- Consumes: `ReminderValue { startHour, endHour, repeat }` from Task 3; `ReminderSettings { startHour, endHour, repeat }` from Task 2; `formatHour` from Task 1

- [ ] **Step 1: Add formatHour import**

In `src/features/settings/SettingsScreen.tsx`, after the existing imports, add:
```ts
import { formatHour } from '@/components/HourRangeSlider';
```

- [ ] **Step 2: Update usePreference keys**

Replace lines 26–33:
```ts
  const { prefs: reminderPrefs, set: setReminderPref } = usePreference([
    'reminder_on',
    'reminder_start_h',
    'reminder_start_ampm',
    'reminder_end_h',
    'reminder_end_ampm',
    'reminder_repeat',
  ]);
```
with:
```ts
  const { prefs: reminderPrefs, set: setReminderPref } = usePreference([
    'reminder_on',
    'reminder_start_hour',
    'reminder_end_hour',
    'reminder_repeat',
  ]);
```

- [ ] **Step 3: Update reminder object**

Replace lines 36–42:
```ts
  const reminder: ReminderValue = {
    startH: (reminderPrefs['reminder_start_h'] as number) ?? 8,
    startAmpm: (reminderPrefs['reminder_start_ampm'] as 'AM' | 'PM') ?? 'AM',
    endH: (reminderPrefs['reminder_end_h'] as number) ?? 8,
    endAmpm: (reminderPrefs['reminder_end_ampm'] as 'AM' | 'PM') ?? 'PM',
    repeat: (reminderPrefs['reminder_repeat'] as string) ?? 'Every day',
  };
```
with:
```ts
  const reminder: ReminderValue = {
    startHour: (reminderPrefs['reminder_start_hour'] as number) ?? 8,
    endHour: (reminderPrefs['reminder_end_hour'] as number) ?? 20,
    repeat: (reminderPrefs['reminder_repeat'] as string) ?? 'Every day',
  };
```

- [ ] **Step 4: Update fmtTime**

Replace line 60:
```ts
  const fmtTime = `${reminder.startH} ${reminder.startAmpm}–${reminder.endH} ${reminder.endAmpm}`;
```
with:
```ts
  const fmtTime = `${formatHour(reminder.startHour)} – ${formatHour(reminder.endHour)}`;
```

- [ ] **Step 5: Update onApply callback in ReminderSheet usage**

Replace lines 144–153:
```ts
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
```
with:
```ts
        onApply={(v) => {
          setReminderPref('reminder_start_hour', v.startHour);
          setReminderPref('reminder_end_hour', v.endHour);
          setReminderPref('reminder_repeat', v.repeat);
          if (reminderOn) {
            scheduleReminders(v as ReminderSettings).catch(console.error);
          }
        }}
```

---

### Task 5: Update _layout.tsx

**Files:**
- Modify: `src/app/_layout.tsx`

**Interfaces:**
- Consumes: `scheduleReminders(settings: ReminderSettings)` from Task 2

- [ ] **Step 1: Update the reminder settings read block**

In `src/app/_layout.tsx`, replace lines 113–118:
```ts
        const startH    = JSON.parse(storage.getString('reminder_start_h') ?? '8') as number;
        const startAmpm = JSON.parse(storage.getString('reminder_start_ampm') ?? '"AM"') as 'AM' | 'PM';
        const endH      = JSON.parse(storage.getString('reminder_end_h') ?? '8') as number;
        const endAmpm   = JSON.parse(storage.getString('reminder_end_ampm') ?? '"PM"') as 'AM' | 'PM';
        const repeat    = JSON.parse(storage.getString('reminder_repeat') ?? '"Every day"') as 'Every day' | 'Weekdays' | 'Weekends';
        await scheduleReminders({ startH, startAmpm, endH, endAmpm, repeat });
```
with:
```ts
        const startHour = JSON.parse(storage.getString('reminder_start_hour') ?? '8') as number;
        const endHour   = JSON.parse(storage.getString('reminder_end_hour') ?? '20') as number;
        const repeat    = JSON.parse(storage.getString('reminder_repeat') ?? '"Every day"') as 'Every day' | 'Weekdays' | 'Weekends';
        await scheduleReminders({ startHour, endHour, repeat });
```

- [ ] **Step 2: Verify end-to-end**

Run `pnpm run android`. Go to Settings → tap the "Reminder time" row (enable Reminders if off first). Confirm:
1. Sheet opens and shows a range slider instead of spin boxes.
2. The live label above the slider updates as you drag (e.g. "8 AM → 8 PM").
3. The axis shows "12 AM" on the left and "11 PM" on the right.
4. Dragging either thumb snaps to integer hours; thumbs cannot cross.
5. Tapping Save closes the sheet and the settings row subtitle updates (e.g. "8 AM – 8 PM · Every day").
6. Repeat buttons (Every day / Weekdays / Weekends) still work correctly.
