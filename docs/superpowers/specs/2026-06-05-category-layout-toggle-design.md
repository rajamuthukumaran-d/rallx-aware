# Category Layout Toggle

**Date:** 2026-06-05
**Branch:** feat/activity

## Overview

Add a toggle to the Activities section of `NewEntrySheet` that lets users switch between the current horizontal-scroll chip row and a wrapping grid of the same chips. The chosen layout persists across sessions via MMKV.

## Files Changed

| File | Change |
|------|--------|
| `src/components/Icon.tsx` | Add `grid` and `list` icon paths |
| `src/storage.ts` | New — singleton MMKV instance |
| `src/hooks/use-preference.ts` | New — general preference hook backed by MMKV |
| `src/features/home/NewEntrySheet.tsx` | Wire hook, add toggle button, swap layout |

## MMKV Setup

`src/storage.ts` exports a single `MMKV` instance:

```ts
import { MMKV } from 'react-native-mmkv';
export const storage = new MMKV();
```

All preference reads/writes go through this singleton.

## `usePreference` Hook

**Signature:**
```ts
usePreference(keys?: string[]): {
  prefs: Record<string, boolean | string | number | undefined>;
  set: (key: string, value: boolean | string | number) => void;
}
```

**Behaviour:**
- **With keys** — reads only the specified keys from MMKV on mount. Re-renders the component when any of those keys change via `set`.
- **No keys** — reads `storage.getAllKeys()` on mount and returns all stored preferences.
- `set(key, value)` writes to MMKV synchronously and updates local state, triggering a re-render.
- Values that haven't been set yet are returned as `undefined`.

**Preference key for this feature:** `"new-activity-cat-layout"` (boolean — `false` = scroll, `true` = grid, default `false`)

## Toggle Button

Placed in the Activities label row (`labelRow`), right side, alongside the existing hint text. It is a 26×26 `Pressable` with a rounded-square border (7px radius), faint accent-tinted background, containing an `Icon`:

- Shows `grid` icon when in scroll mode (tap → switch to grid)
- Shows `list` icon when in grid mode (tap → switch to scroll)

## Layout Modes

**Scroll mode (default, `isGrid = false`):**
Unchanged — existing `ScrollView` with `horizontal` prop, `marginHorizontal: -20`, `paddingHorizontal: 20`, `gap: 9`.

**Grid mode (`isGrid = true`):**
Replace the `ScrollView` with a `View`:
```
flexDirection: 'row'
flexWrap: 'wrap'
gap: 9
paddingHorizontal: 20
```
Same `CategoryChip` components at `md` size — no chip style changes.

## New Icons

Two new paths added to `Icon.tsx`:

| Name | SVG path |
|------|----------|
| `grid` | `M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z` |
| `list` | `M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01` |

## Installation

`react-native-mmkv` must be added before implementing. It requires a native rebuild (consistent with the project already using `op-sqlite`).

```bash
pnpm add react-native-mmkv
```

## Out of Scope

- No migration needed — first preference key, storage starts empty.
- No settings screen integration — raw hook usage only.
- No change to `CategoryChip` size or style.
