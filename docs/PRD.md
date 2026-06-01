# Rallx Aware — Product Requirements Document

**Platform:** Android (React Native)
**Version:** 1.0
**Date:** June 2026
**Tech Stack:** React Native · NativeWind · React Native Paper
**Database:** op-sqlite (entries/stats) + MMKV (settings/preferences)

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Goals & Success Metrics](#2-goals--success-metrics)
3. [Database Design](#3-database-design)
4. [Feature Specifications](#4-feature-specifications)
   - 4.1 [Journal Entry Logging](#41-journal-entry-logging)
   - 4.2 [Categories](#42-categories)
   - 4.3 [Hourly Notifications](#43-hourly-notifications)
   - 4.4 [Home Page](#44-home-page)
   - 4.5 [Stats Page](#45-stats-page)
   - 4.6 [Calendar Page](#46-calendar-page)
   - 4.7 [Pomodoro Timer](#47-pomodoro-timer)
   - 4.8 [Export & Import](#48-export--import)
5. [Navigation Structure](#5-navigation-structure)
6. [Non-Functional Requirements](#6-non-functional-requirements)
7. [Onboarding Flow](#7-onboarding-flow)
8. [Open Questions & Future Scope](#8-open-questions--future-scope)
9. [Key Dependencies](#9-key-dependencies)
10. [Revision History](#10-revision-history)

---

## 1. Product Overview

Rallx Aware is a personal productivity journaling app for Android that helps users log what they are doing throughout the day, reflect on time allocation, and build consistent productive habits. Users are nudged hourly to record activities, can review patterns over time, and have access to a Pomodoro timer that integrates directly with the journal.

| Field      | Details                                                 |
| ---------- | ------------------------------------------------------- |
| Platform   | Android (React Native)                                  |
| Version    | 1.0                                                     |
| Tech Stack | React Native, NativeWind, React Native Paper            |
| Database   | op-sqlite (entries/stats) + MMKV (settings/preferences) |
| Status     | Initial PRD — Pre-development                           |

---

## 2. Goals & Success Metrics

### 2.1 Product Goals

- Help users become more aware of how they spend time each day.
- Reduce friction of journaling via hourly nudges and quick-entry UI.
- Surface meaningful insights via stats and calendar views.
- Support deep-work sessions via an integrated Pomodoro timer.

### 2.2 Success Metrics

| Metric                      | Target                                      | Timeframe            |
| --------------------------- | ------------------------------------------- | -------------------- |
| Daily active logging rate   | ≥ 5 entries logged per day                  | 30 days post-install |
| Notification action rate    | ≥ 40% of notifications result in entry      | First month          |
| 7-day retention             | ≥ 60% of users return on day 7              | Post-launch          |
| Pomodoro session completion | ≥ 2 full cycles per week per active user    | 30 days              |
| Export usage                | Users can reliably restore data from export | QA sign-off          |

---

## 3. Database Design

### 3.1 Recommended Stack

**Primary DB: op-sqlite**
A high-performance React Native SQLite library. Handles all structured relational data — entries, categories, and Pomodoro sessions. The database file can be copied directly for export/import, satisfying that requirement with no extra tooling.

**Settings Store: MMKV**
Extremely fast key-value store backed by native memory-mapped files. Used for all user preferences: notification window, Pomodoro intervals, theme, etc. MMKV data is exported alongside the SQLite file in a JSON sidecar.

### 3.2 Schema

#### Table: `categories`

| Column                 | Type    | Constraints               | Notes                                 |
| ---------------------- | ------- | ------------------------- | ------------------------------------- |
| `id`                   | INTEGER | PRIMARY KEY AUTOINCREMENT |                                       |
| `name`                 | TEXT    | NOT NULL UNIQUE           | e.g. "Deep Work", "Meeting"           |
| `icon`                 | TEXT    | NOT NULL                  | Emoji or icon key                     |
| `color`                | TEXT    | NOT NULL                  | Hex color string                      |
| `default_productivity` | INTEGER | CHECK(1..5)               | Pre-filled productivity suggestion    |
| `is_default`           | INTEGER | DEFAULT 0                 | 1 = shipped default, 0 = user-created |
| `sort_order`           | INTEGER | DEFAULT 0                 | User-defined display order            |
| `created_at`           | TEXT    | NOT NULL                  | ISO-8601 timestamp                    |

#### Table: `entries`

| Column                | Type    | Constraints                         | Notes                                    |
| --------------------- | ------- | ----------------------------------- | ---------------------------------------- |
| `id`                  | INTEGER | PRIMARY KEY AUTOINCREMENT           |                                          |
| `category_id`         | INTEGER | FK → categories.id                  |                                          |
| `note`                | TEXT    | NULLABLE                            | Optional free-text note                  |
| `productivity`        | INTEGER | CHECK(1..5), NOT NULL               | Defaults from category if not overridden |
| `entry_time`          | TEXT    | NOT NULL                            | ISO-8601, hour slot being logged         |
| `source`              | TEXT    | DEFAULT "manual"                    | "notification" \| "manual" \| "pomodoro" |
| `pomodoro_session_id` | INTEGER | FK → pomodoro_sessions.id, NULLABLE | Set when created from Pomodoro prompt    |
| `created_at`          | TEXT    | NOT NULL                            | Actual creation timestamp                |

#### Table: `pomodoro_sessions`

| Column               | Type    | Constraints               | Notes                                     |
| -------------------- | ------- | ------------------------- | ----------------------------------------- |
| `id`                 | INTEGER | PRIMARY KEY AUTOINCREMENT |                                           |
| `work_duration_min`  | INTEGER | NOT NULL                  | Work interval in minutes                  |
| `break_duration_min` | INTEGER | NOT NULL                  | Break interval in minutes                 |
| `cycles_completed`   | INTEGER | DEFAULT 0                 | Increments per completed cycle            |
| `started_at`         | TEXT    | NOT NULL                  | Session start timestamp                   |
| `ended_at`           | TEXT    | NULLABLE                  | Set on session end or abandon             |
| `prompt_shown`       | INTEGER | DEFAULT 0                 | 1 = entry prompt was shown after 2 cycles |

#### MMKV Settings Keys

| Key                  | Type    | Default  | Description                           |
| -------------------- | ------- | -------- | ------------------------------------- |
| `notif_start_hour`   | number  | 8        | Notification window start (24h)       |
| `notif_end_hour`     | number  | 22       | Notification window end (24h)         |
| `notif_enabled`      | boolean | true     | Master toggle                         |
| `pomodoro_work_min`  | number  | 25       | Default Pomodoro work duration        |
| `pomodoro_break_min` | number  | 5        | Default Pomodoro break duration       |
| `theme`              | string  | "system" | "light" \| "dark" \| "system"         |
| `onboarding_done`    | boolean | false    | Whether onboarding has been completed |

---

## 4. Feature Specifications

### 4.1 Journal Entry Logging

The core journaling unit. Each entry represents what the user did during a given hour.

#### Entry Fields

| Field        | Required         | Behaviour                                                                                     |
| ------------ | ---------------- | --------------------------------------------------------------------------------------------- |
| Category     | Yes              | Dropdown from user's category list (defaults + custom). Cannot submit without selecting.      |
| Note         | No               | Free-text, multi-line, max 500 chars.                                                         |
| Productivity | No (auto-filled) | Slider 1–5. Pre-populated from selected category's `default_productivity`. User can override. |
| Entry time   | Auto             | Set to the previous full hour (e.g. tapping at 3:45 PM logs for 3:00–4:00 PM). Not editable.  |

#### Entry Actions

- **Create:** via notification tap or manual "+" FAB button.
- **Edit:** tap any existing entry to edit note, category, or productivity.
- **Delete:** swipe-to-delete with confirmation dialog.
- One entry per hour slot is allowed. A second submission to the same slot opens the edit screen for the existing entry.

---

### 4.2 Categories

#### Default Categories (Shipped)

| Category        | Icon | Default Productivity |
| --------------- | ---- | -------------------- |
| Work            | 💻   | 5                    |
| Meetings        | 📅   | 3                    |
| Learning        | 📚   | 4                    |
| Exercise        | 🏃   | 4                    |
| Admininstration | 📧   | 2                    |
| Break           | ☕   | 2                    |
| Movies          | 🍿   | 1                    |
| Series          | 🎬   | 1                    |
| Chores          | 🏠   | 3                    |
| Gaming          | 🎮   | 1                    |
| Short videos    | 📱   | 1                    |
| Youtube         | 📺   | 1                    |
| Cooking         | 🍳   | 3                    |
| Social          | 💬   | 3                    |
| Sports          | ⚽   | 4                    |
| Grooming        | 🚿   | 3                    |
| Travel          | 🚗   | 3                    |
| Shopping        | 🛒   | 2                    |
| Reading         | 📚   | 4                    |
| Tinkering       | 🤖   | 4                    |

#### Custom Category Management

- Users can add, edit, and delete custom categories.
- Each custom category requires: name, emoji/icon, color, and default productivity (1–5).
- Default categories cannot be deleted, only hidden.
- Deleting a custom category prompts the user to re-assign its entries to another category, or keep as orphan.

---

### 4.3 Hourly Notifications

#### Scheduling

- User sets a daily notification window (e.g. 08:00–22:00) in Settings.
- One notification is sent at the top of every hour within the window.
- Scheduling uses Android's `AlarmManager` with EXACT alarms and survives device reboot via a `BroadcastReceiver`.
- The window persists across days automatically.

#### Notification Behaviour

- **Title:** "What did you do this past hour?"
- **Body:** displays the time slot, e.g. "Log your 2:00–3:00 PM activity."
- Tapping the notification opens the New Entry screen pre-set to the previous full hour.
- Only the most recent hour can be logged from a notification. Missed hours cannot be back-filled from a notification (manual entry from the Home screen is still possible).
- A single "Do it now" action button on the notification opens the entry form.
- Notifications are cancelled if the user disables them in Settings.

> **⚠️ Android Permissions Required**
> `SCHEDULE_EXACT_ALARM` (Android 12+) and `POST_NOTIFICATIONS` (Android 13+) must be requested at onboarding. The app should gracefully handle denial and show an in-app prompt to re-enable.

---

### 4.4 Home Page

The landing screen. Shows the journal feed for a selected time range and provides quick access to logging.

#### Time Range Tabs

- Three tabs: **Day | Week | Month**.
- **Day view:** chronological list of entries for the selected date. A date picker allows navigation to past days.
- **Week view:** grouped by day, showing each day's entries collapsible. Defaults to current week.
- **Month view:** grouped by day, condensed summary (category chip + productivity badge per entry). Defaults to current month.

#### Entry Card

- Shows: time slot, category (icon + name + color chip), productivity indicator (1–5 stars/dots), note preview (truncated to 2 lines).
- Tapping opens full edit view.

#### FAB (Floating Action Button)

- Always visible. Opens New Entry form for the current/previous hour.

---

### 4.5 Stats Page

Provides aggregated insights into how time is being spent.

#### Time Range Selector

- Toggle: **Today | This Week | This Month**.
- Custom date range picker (deferred to v1.1).

#### Visualisations

- **Donut / pie chart:** time split by category for the selected range.
- **Bar chart:** daily total entries, coloured by average productivity for week/month views.
- **Top category card:** highlights the most-logged category for the period.
- **Average productivity score** for the period, displayed as a large number with a trend arrow vs. the previous period.

#### Category Breakdown Table

| Column            | Description                               |
| ----------------- | ----------------------------------------- |
| Category          | Icon + name                               |
| Hours logged      | Count of entries × 1 hour                 |
| % of total        | Share of logged time                      |
| Avg. productivity | Mean productivity score for that category |

---

### 4.6 Calendar Page

A monthly calendar view with productivity-based day colouring for quick habit tracking.

#### Day Colouring Logic

| Condition                       | Colour             | Meaning              |
| ------------------------------- | ------------------ | -------------------- |
| Avg. productivity > 3.0         | 🟢 Green `#0E9F6E` | Productive day       |
| Avg. productivity ≤ 3.0 and > 0 | 🔴 Red `#E02424`   | Low-productivity day |
| No entries logged               | ⚪ Gray / neutral  | No data              |
| Future date                     | Muted              | Not yet applicable   |

#### Calendar Header Summary

- Total **productive days** (green) in the viewed month.
- Total **non-productive days** (red) in the viewed month.
- **Longest productive streak** (consecutive green days).

#### Day Detail

- Tapping a day opens a bottom sheet showing that day's entry list (same as Day view in Home).

---

### 4.7 Pomodoro Timer

A fully customisable Pomodoro timer that runs in the background (Android Foreground Service) and integrates with the journal.

#### Timer Configuration

- Work interval: configurable, default 25 min (min 5, max 90).
- Break interval: configurable, default 5 min (min 1, max 30).
- Settings persist in MMKV and apply to the next session.

#### Timer States

| State          | Description                                                                         |
| -------------- | ----------------------------------------------------------------------------------- |
| Idle           | No session running. Shows start button and current config.                          |
| Work           | Countdown for work interval. Persistent notification showing remaining time.        |
| Break          | Countdown for break interval. Persistent notification with different colour/label.  |
| Paused         | Timer paused. Can resume or abandon.                                                |
| Awaiting entry | After 2 completed cycles (Work+Break+Work+Break), user is prompted to log an entry. |

#### Background Execution

- Timer runs as an Android **Foreground Service** with a persistent notification showing current phase and remaining time.
- On cycle completion, a high-priority notification is fired.
- After 2 cycles: notification prompts "Log what you accomplished" — tapping opens a New Entry form.
- The `pomodoro_session_id` is passed to the entry so it can be linked in the DB.
- The session state persists across app restarts (state stored in MMKV).

> **📝 Android Implementation Note**
> Use `@notifee/react-native` for the foreground service and notification management. The foreground service requires `FOREGROUND_SERVICE` permission and a visible notification — mandatory for Android 8+.

---

### 4.8 Export & Import

#### Export

- Accessible from **Settings → Data → Export** (Pomodoro config has moved to the Pomodoro tab).
- Packages the op-sqlite `.db` file + a `settings.json` (MMKV dump) into a single `.zip` archive named `rallx-aware_backup_YYYY-MM-DD.zip`.
- Uses React Native Share to let the user save to Files, Google Drive, email, etc.
- Export includes all entries, categories, and Pomodoro sessions.

#### Import

- Accessible from **Settings → Data → Import**.
- User picks a `.zip` file via the system file picker.
- App validates the archive (checks for expected `.db` and `settings.json`).
- A confirmation dialog warns that importing will **replace all current data**.
- On confirm: existing DB is overwritten with the imported `.db`, MMKV is re-seeded from `settings.json`, app reloads.
- On failure: shows error toast, existing data is untouched (import is atomic — write to temp path, then swap).

---

## 5. Navigation Structure

Bottom tab navigation with 5 primary destinations. When a Pomodoro session is active, the tab icon shows a live indicator badge with the remaining time phase.

| Position | Tab      | Icon | Screen(s)                           | Notes                                       |
| -------- | -------- | ---- | ----------------------------------- | ------------------------------------------- |
| 1        | Home     | 📋   | Feed with Day/Week/Month tabs       | Default landing tab                         |
| 2        | Stats    | 📊   | Stats with toggle                   |                                             |
| 3        | Pomodoro | ⏱️   | Full Pomodoro timer screen          | Replaces modal; active session shown inline |
| 4        | Calendar | 📅   | Monthly calendar view               |                                             |
| 5        | Settings | ⚙️   | Settings, Export/Import, Categories | Pomodoro config moved to Pomodoro tab       |

### Pomodoro Tab — Screen Details

The Pomodoro timer is now a first-class tab screen rather than a modal. This gives users persistent, one-tap access to the timer without navigating away from their context.

- Displays the current timer phase (Work / Break / Idle) full-screen with a large circular countdown.
- Timer configuration (work/break intervals) is accessible via a settings icon in the top-right of the screen.
- When a session is active and the user switches to another tab, the timer continues running in the background (Foreground Service). The Pomodoro tab icon shows a pulsing indicator to signal an active session.
- The "Log what you did" entry prompt after 2 cycles appears as an in-screen bottom sheet on the Pomodoro tab, or as a notification if the app is backgrounded.

### Modal / Sheet Screens

- **New Entry** — full-screen modal triggered by FAB or notification tap.
- **Edit Entry** — same as New Entry, pre-populated.
- **Day Detail** — bottom sheet from Calendar day tap.
- **Category Manager** — pushed screen from Settings.

---

## 6. Non-Functional Requirements

| Area                | Requirement                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Performance         | Stats queries for a month of entries must complete in < 300ms. Use SQLite indexes on `entry_time` and `category_id`.  |
| Offline-first       | App is fully functional with no internet connection. No network calls in v1.                                          |
| Battery             | Pomodoro foreground service must not cause excessive wake-locks. Use WorkManager for timer scheduling where possible. |
| Storage             | DB file should remain < 50MB for 2 years of hourly entries (~17,500 rows). Estimated < 5MB.                           |
| Accessibility       | All interactive elements must have `accessibilityLabel`. Minimum tap target 44×44dp. Support dynamic font sizes.      |
| Theme               | Respect system dark/light mode. Override available in Settings.                                                       |
| Min Android version | Android 8.0 (API 26) — required for Foreground Service and exact alarms.                                              |
| Crash-free rate     | Target ≥ 99.5% crash-free sessions (tracked via Sentry or Firebase Crashlytics).                                      |

---

## 7. Onboarding Flow

1. **Welcome screen** — app name, one-line value prop, "Get Started" button.
2. **Notification permission** — explain the hourly nudge, request `POST_NOTIFICATIONS`. If denied, show "You can enable later in Settings."
3. **Exact alarm permission** — request `SCHEDULE_EXACT_ALARM` (Android 12+). Deep-link to system settings if needed.
4. **Set notification window** — time range picker (start / end hour), default 08:00–22:00.
5. **Pomodoro defaults** — brief explainer, show default 25/5 config, allow adjustment.
6. **Done** — navigate to Home tab.

> Onboarding is shown only once. `onboarding_done` is set to `true` in MMKV after completion.

---

## 8. Open Questions & Future Scope

### 8.1 Deferred to v1.1+

- Cloud sync / backup (Google Drive API or Supabase).
- Home screen widget showing today's productivity score.
- Custom date range in Stats.
- Tags / sub-categories for entries.
- Weekly review screen with AI-generated summary.
- iOS port.

### 8.2 Open Questions

| Question                                                        | Owner   | Status |
| --------------------------------------------------------------- | ------- | ------ |
| Should the app support multiple users / profiles on one device? | Product | Open   |
| Should entries allow attaching photos?                          | Product | Open   |
| Should the Pomodoro entry prompt be skippable without penalty?  | Product | Open   |
| Is a PIN / biometric lock needed for journal privacy?           | Product | Open   |

---

## 9. Key Dependencies

| Library                               | Purpose                              | Notes                                       |
| ------------------------------------- | ------------------------------------ | ------------------------------------------- |
| `op-sqlite`                           | Primary database                     | Fastest RN SQLite binding                   |
| `react-native-mmkv`                   | Settings store                       | Much faster than AsyncStorage               |
| `react-native-paper`                  | UI component library                 | MD3 design                                  |
| `nativewind`                          | Utility-first styling                | Tailwind for RN                             |
| `@notifee/react-native`               | Notifications & foreground service   | More control than built-in RN notifications |
| `react-native-background-timer`       | Background Pomodoro timing           | Pair with Foreground Service                |
| `react-native-fs`                     | File system access for export/import |                                             |
| `react-native-document-picker`        | Import file picker                   |                                             |
| `react-native-share`                  | Export share sheet                   |                                             |
| `victory-native` / `react-native-svg` | Charts on Stats page                 | Victory is built on RNSVG                   |
| `@react-navigation/native`            | Navigation                           | Bottom tabs + stack + modals                |
| `date-fns`                            | Date manipulation                    | Lightweight, tree-shakeable                 |

---

## 10. Revision History

| Version | Date      | Author  | Summary                                 |
| ------- | --------- | ------- | --------------------------------------- |
| 1.0     | June 2026 | Product | Initial PRD — all core features defined |
