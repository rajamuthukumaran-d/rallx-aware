# gemini.md

This file provides guidance to Gemini (Antigravity) when working with code in this repository.

## Critical Instructions

- **Expo Version**: Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code. Do not use deprecated APIs or generic advice.
- **Package Manager**: Use **pnpm** (not npm or yarn). The lockfile is `pnpm-lock.yaml`.

## Commands

```bash
pnpm start              # Start Expo dev server (interactive)
pnpm run android        # Start on Android emulator/device
pnpm run ios            # Start on iOS simulator/device
pnpm run web            # Start web build
pnpm run lint           # Run ESLint via expo lint
```

## Architecture & Conventions

### Directory Layout
- **Source code**: All application source code must live under `src/` (not the Expo default `app/`).
- **Routing**: `expo-router` is used. Routes are located inside `src/app/`.
- **Path Aliases**: Use `@/*` for `src/*` and `@/assets/*` for `assets/*`.

### Styling & Theming
- **Libraries**: NativeWind (Tailwind CSS) and React Native Paper (Material Design 3 components).
- **Theme Source of Truth**: Colors, spacing, and font constants live in `src/constants/theme.ts`.
- **Hooks**: Use the custom hook `useTheme()` (`src/hooks/use-theme.ts`) to access theme colors for light/dark mode.
- **Insets**: Use platform-aware bottom offsets (iOS: 50, Android: 80) for tab bar clearance.

### Data Storage
- **op-sqlite**: High-performance SQLite database for structured data (`entries`, `categories`, `pomodoro_sessions`).
- **react-native-mmkv**: Fast key-value store for user preferences and settings.

### Android Specifics (v1.0 Goal)
- Targets Android 8.0+ (API 26).
- Pomodoro timer runs via an Android **Foreground Service** using `@notifee/react-native`.
- Hourly alerts scheduled using `AlarmManager` exact alarms.
- Required permissions to request and handle:
  - `SCHEDULE_EXACT_ALARM` (Android 12+)
  - `POST_NOTIFICATIONS` (Android 13+)
  - `FOREGROUND_SERVICE`

## Database Schemas & Keys

Refer to `docs/PRD.md` for details on:
1. `categories` table columns & default values
2. `entries` table columns & relationships
3. `pomodoro_sessions` table columns
4. MMKV Settings Keys (`notif_start_hour`, `notif_end_hour`, `notif_enabled`, `pomodoro_work_min`, `pomodoro_break_min`, `theme`, `onboarding_done`)
