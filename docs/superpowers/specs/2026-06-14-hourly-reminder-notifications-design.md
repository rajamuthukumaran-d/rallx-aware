# Hourly Reminder Notifications — Design Spec

**Date:** 2026-06-14  
**Branch:** feat/notification  
**Status:** Approved

---

## Overview

Add hourly push notifications that remind the user to log their activity within a configurable time range. Tapping a notification opens the Home tab with the `NewEntrySheet` pre-opened for the previous hour's slot. Notifications are local (no Firebase/server), scheduled 3 days ahead using `expo-notifications`.

---

## 1. Data Model

### ReminderValue (updated)

```ts
// Before
export interface ReminderValue {
  h: number;
  m: number;
  ampm: 'AM' | 'PM';
  repeat: string;
}

// After
export interface ReminderValue {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
  repeat: string;
}
```

Minutes are removed — the user picks hours only.

### MMKV Storage Keys

| Key | Type | Default |
|---|---|---|
| `reminder_on` | boolean | `true` |
| `reminder_start_h` | number (1–12) | `8` |
| `reminder_start_ampm` | `'AM'`\|`'PM'` | `'AM'` |
| `reminder_end_h` | number (1–12) | `8` |
| `reminder_end_ampm` | `'AM'`\|`'PM'` | `'PM'` |
| `reminder_repeat` | `'Every day'`\|`'Weekdays'`\|`'Weekends'` | `'Every day'` |

Default range: 8 AM – 8 PM (12 hours/day). Persisted via the existing `usePreference` hook. `SettingsScreen` reads and writes these keys directly — no more local `useState` for reminder state.

---

## 2. UI — ReminderSheet

Replace the single time wheel with two side-by-side `TimeColumn` components:

```
[ FROM ]           [ TO ]
  ↑                  ↑
  8                  8
  ↓                  ↓
 [AM] [PM]         [AM] [PM]

         →  (arrow label between)
```

- Each column: hour scroll (1–12, no minutes) + AM/PM toggle
- Arrow `→` label between the two columns
- Repeat section (Every day / Weekdays / Weekends) stays unchanged
- Sheet title: "Reminder time" (unchanged)
- Validation: if `endH` resolves to ≤ `startH` in 24h, show an inline error and disable Save

---

## 3. Notification Service

**File:** `src/notifications/reminderService.ts`

### `requestPermissions()`
- Calls `expo-notifications` `requestPermissionsAsync()`
- On Android 12+: also checks `SCHEDULE_EXACT_ALARM` availability and prompts if needed
- Called once on app mount

### `scheduleReminders(settings: ReminderSettings)`
1. Calls `cancelAllScheduledNotificationsAsync()` to clear the old schedule
2. Converts `startH`/`startAmpm` and `endH`/`endAmpm` to 24h integers
3. Loops over the next 3 days × each hour in range
4. Skips days that don't match the `repeat` setting:
   - `'Weekdays'` → skip Saturday (6) and Sunday (0)
   - `'Weekends'` → skip Monday–Friday (1–5)
5. For each valid slot, schedules a notification at the **top of that hour** with:
   - A randomly selected title/body pair from the message pool (see §3.1)
   - Data payload: `{ entryTime: "YYYY-MM-DD HH:00:00" }` where HH is the **previous** hour (slot being logged)
   - Trigger: `{ type: 'date', date: <exact Date object> }`
6. Max 60 notifications queued (20 hrs × 3 days), well within Android's 500 exact alarm limit and iOS's 64 limit

### `cancelAllReminders()`
- Calls `cancelAllScheduledNotificationsAsync()`

### 3.1 Message Pool (9 pairs, randomly selected per slot)

| # | Title | Body |
|---|---|---|
| 1 | "Yes, it's me again 👋" | "What went down {slot}? I'll keep asking. You know how this works." |
| 2 | "Hourly interruption. You're welcome. 🙃" | "What went down {slot}? Log it and I'll leave you alone. For an hour." |
| 3 | "Breaking news: an hour passed 📰" | "Witnesses report you were busy {slot}. Care to confirm?" |
| 4 | "Your journal misses you 🥺" | "It's been exactly one hour. What happened {slot}? Don't leave it on read." |
| 5 | "Not gonna lie, I'll keep showing up ⏰" | "{slot} needs a log. Future you will be grateful. Present you — just do it." |
| 6 | "Plot twist: you have to log this 📝" | "{slot} just happened. I know. You know. Let's make it official." |
| 7 | "I'm not mad. Just logging. 😐" | "{slot} went unwatched by your journal. That ends now." |
| 8 | "This is your conscience speaking 🎙️" | "What exactly were you doing {slot}? Be honest. It's just us." |
| 9 | "You thought this hour would go unnoticed 😏" | "It didn't. Log {slot}. I've got nowhere else to be." |

`{slot}` is replaced with the human-readable label (e.g. `"2–3 PM"`) at schedule time using the existing `slotLabel()` utility from `src/utils/slotUtils.ts`.

---

## 4. App Lifecycle Integration

### `src/app/_layout.tsx` changes

**On mount:**
1. Create notification channel (`reminder-channel`, importance HIGH) for Android
2. Call `requestPermissions()`
3. Read `reminder_on` from MMKV; if true, call `scheduleReminders(settings)`
4. Register `Notifications.addNotificationResponseReceivedListener` for tap handling

**Notification tap handler:**
1. Extract `entryTime` from `notification.request.content.data`
2. Call `router.replace('/')` to navigate to Home tab
3. Set `pendingEntryTime` in `NotificationContext`

**Reschedule triggers (from SettingsScreen):**
- Toggle on → `scheduleReminders()`
- Toggle off → `cancelAllReminders()`
- Save new range/repeat while on → `scheduleReminders()` (implicitly cancels old schedule first)

### `src/notifications/NotificationContext.tsx` (new file)

Lightweight React context at layout level:

```ts
interface NotificationContextValue {
  pendingEntryTime: string | null;
  setPendingEntryTime: (t: string | null) => void;
}
```

`HomeScreen` reads `pendingEntryTime`. When non-null and screen is focused, it opens `NewEntrySheet` for that `entryTime` and calls `setPendingEntryTime(null)` to clear it.

---

## 5. Android Configuration

### `app.json` additions

```json
{
  "plugins": [
    ["expo-notifications", {
      "icon": "./assets/images/icon.png",
      "color": "#ffffff",
      "androidMode": "default"
    }]
  ],
  "android": {
    "permissions": [
      "SCHEDULE_EXACT_ALARM",
      "USE_EXACT_ALARM",
      "POST_NOTIFICATIONS",
      "RECEIVE_BOOT_COMPLETED"
    ]
  }
}
```

### Permission notes
- `SCHEDULE_EXACT_ALARM` — exact hourly scheduling on Android 12+; user may be prompted to allow in system settings
- `USE_EXACT_ALARM` — Android 13+ clock-app tier, no user dialog needed
- `POST_NOTIFICATIONS` — runtime request on Android 13+
- `RECEIVE_BOOT_COMPLETED` — `expo-notifications` uses this to restore alarms after reboot (automatic)

A native rebuild (`pnpm run android`) is required after adding the plugin.

---

## 6. Files Touched

| File | Change |
|---|---|
| `src/features/settings/ReminderSheet.tsx` | Replace single wheel with FROM/TO range, remove minutes, update `ReminderValue` type |
| `src/features/settings/SettingsScreen.tsx` | Move reminder state to MMKV, update subtitle display, trigger reschedule on change |
| `src/app/_layout.tsx` | Add permissions request, notification channel, tap listener, `NotificationContext` provider |
| `src/notifications/reminderService.ts` | New — schedule/cancel logic, message pool |
| `src/notifications/NotificationContext.tsx` | New — context for bridging tap → HomeScreen |
| `src/features/home/HomeScreen.tsx` | Observe `NotificationContext`, auto-open `NewEntrySheet` when `pendingEntryTime` is set |
| `app.json` | Add `expo-notifications` plugin + Android permissions |

---

## 7. Out of Scope

- iOS support (deferred to v1.1; note: iOS caps pending notifications at 64, so reduce pre-schedule to 3 days × max 21 hrs = 63 when iOS is added)
- Server-side / remote push notifications
- Notification history or in-app notification centre
- Per-day custom schedules (e.g. different hours on Monday vs Friday)
