# First-Launch UX Defaults — Design Spec

**Date:** 2026-06-17  
**Scope:** Four targeted default-value changes that improve the out-of-box experience for new installs.

---

## Problem

New users land in an opinionated state that reflects development defaults rather than good UX:

- "Work" is pre-selected as the default category, forcing a choice the user didn't make.
- Hourly notifications fire immediately on first launch without consent.
- The category picker opens in horizontal scroll (harder to scan) instead of the grid layout that shows all options at once.
- The app hard-codes a dark theme regardless of the device OS setting.

---

## Changes

### 1. No default category in seeds

**File:** `src/db/seeds.ts`

Change `Work`'s `isDefault` from `1` to `0`. All 17 seed categories will have `isDefault: 0`. The New Entry sheet already handles `defaultCatId === null` (shows empty activity list), so no other code changes are required.

**Why:** A "default" category implies a preference the user hasn't expressed. Forcing an intentional first tap is better than silently pre-filling.

---

### 2. Notifications off by default

**Files:** `src/app/_layout.tsx`, `src/features/settings/SettingsScreen.tsx`

| Location | Current | New |
|---|---|---|
| `_layout.tsx` line 111 — `NotificationSetup` boot logic | `on === undefined ? true` | `on === undefined ? false` |
| `SettingsScreen.tsx` line 35 — toggle display state | `?? true` | `?? false` |

Both reads of `reminder_on` must use the same fallback so the toggle and the scheduler agree on first launch.

**Why:** Sending notifications without explicit user opt-in is a poor first impression and may violate platform UX guidelines.

---

### 3. Grid layout by default in New Entry sheet

**File:** `src/features/home/NewEntrySheet.tsx`

Line 75: `prefs[CAT_LAYOUT_KEY] ?? false` → `?? true`

`false` = horizontal scroll; `true` = grid. Users can still toggle. The preference is persisted on first toggle so the change only affects users who have never changed it.

**Why:** Grid shows all categories simultaneously — much easier to scan than a horizontal strip.

---

### 4. System theme + correct accent defaults

**Files:** `src/app/_layout.tsx`, `src/features/settings/SettingsScreen.tsx`

| Location | Current | New |
|---|---|---|
| `_layout.tsx` line 143 — color scheme fallback | `?? 'dark'` | `?? 'system'` |
| `SettingsScreen.tsx` line 156 — ThemeSheet selected value | `?? 'dark'` | `?? 'system'` |

Accent defaults (`useSystemAccent ?? true`) are already correct:
- **Android:** `useSystemAccent = true` → Material You dynamic color via `PlatformColor('@android:color/system_accent1_500')`.
- **iOS:** the `Platform.OS === 'android'` guard is never true, so accent falls back to `themeAccent ?? DEFAULT_ACCENT` (`#1A56DB`, Blue). No change needed.

**Why:** Matching the OS color scheme on first open feels native and avoids jarring the user with a forced dark or light mode.

---

## Files Changed

| File | Lines affected |
|---|---|
| `src/db/seeds.ts` | Line 6 — `isDefault` for Work |
| `src/app/_layout.tsx` | Line 111 (reminder default), Line 143 (theme default) |
| `src/features/settings/SettingsScreen.tsx` | Line 35 (reminder default), Line 156 (ThemeSheet default) |
| `src/features/home/NewEntrySheet.tsx` | Line 75 (layout default) |

---

## Non-goals

- No migration needed: all changes only affect the fallback value when a key is absent from MMKV. Existing users with stored preferences are unaffected.
- No UI changes — this is purely default-value wiring.
- Seeds only run when the `categories` table is empty (fresh install), so existing category data is untouched.
