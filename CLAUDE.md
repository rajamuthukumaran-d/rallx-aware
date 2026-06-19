# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Rules

- Never create, edit, or modify anything inside the `.git` directory.
- When using superpowers skills (brainstorming, subagent-driven-development, writing-plans, etc.), do not commit anything to git unless the user explicitly asks.

## Commands

```bash
pnpm start              # Start Expo dev server (interactive — pick platform from menu)
pnpm run android        # Start on Android emulator/device
pnpm run ios            # Start on iOS simulator/device
pnpm run web            # Start web build
pnpm run lint           # Run ESLint via expo lint
```

This project uses **pnpm** (not npm or yarn) — `pnpm-lock.yaml` is the lock file.

There is no test suite configured yet. To add one, follow the [Expo Jest guide](https://docs.expo.dev/develop/unit-testing/).

## Architecture

**Rallx Aware** is an Android-first productivity journaling app. Users log what they did each hour, review patterns in stats/calendar views, and run a Pomodoro timer that links sessions back to journal entries. iOS is deferred to v1.1; web is a secondary target.

### Source layout

All application source lives under `src/` (not the Expo default `app/`). The path alias `@/*` resolves to `src/*` and `@/assets/*` resolves to `assets/*` (see `tsconfig.json`).

File-based routing via **expo-router**: routes are files inside `src/app/`. The root layout (`src/app/_layout.tsx`) wraps everything in a `ThemeProvider` and renders `AppTabs` — a `NativeTabs` (expo-router unstable native tabs) component. Platform-specific files follow the `.web.tsx` / `.tsx` pattern (e.g. `app-tabs.web.tsx` for web, `app-tabs.tsx` for native).

### Planned navigation (5 tabs — not yet built)

| Tab      | Route file          |
|----------|---------------------|
| Home     | `src/app/index.tsx` |
| Stats    | TBD                 |
| Pomodoro | TBD                 |
| Calendar | TBD                 |
| Settings | TBD                 |

### Theming

Colors, spacing, and font constants live in `src/constants/theme.ts` — single source of truth. Use the `useTheme()` hook (`src/hooks/use-theme.ts`) for component-level access; it wraps `useColorScheme` and returns the correct `Colors` palette for light/dark. Use the `Spacing` constants (not raw pixel numbers) for margins/padding. `BottomTabInset` is platform-aware (iOS: 50, Android: 80) and must be added to bottom padding on scrollable screens so content clears the tab bar.

### Planned storage (not yet installed)

- **op-sqlite** — SQLite for structured data: `entries`, `categories`, `pomodoro_sessions` tables. Index `entry_time` and `category_id` for the stats queries.
- **react-native-mmkv** — key-value store for all user preferences/settings.

Full schema and MMKV keys are documented in `docs/PRD.md` § 3.

### Planned dependencies (not yet installed)

NativeWind (Tailwind-style styling), React Native Paper (MD3 components), `@notifee/react-native` (hourly notifications + Pomodoro foreground service), `victory-native` / `react-native-svg` (charts). See `docs/PRD.md` § 9 for the full dependency list.

### Android specifics

The app targets Android 8.0+ (API 26). The Pomodoro timer runs as a **Foreground Service** (via `@notifee/react-native`); hourly notifications use `AlarmManager` exact alarms. Required permissions: `SCHEDULE_EXACT_ALARM` (Android 12+), `POST_NOTIFICATIONS` (Android 13+), `FOREGROUND_SERVICE`.
