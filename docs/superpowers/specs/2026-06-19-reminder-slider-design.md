# Reminder Time Sheet — Range Slider Replacement

**Date:** 2026-06-19  
**Status:** Approved

## Summary

Replace the dual spin-box (up/down chevron buttons + AM/PM toggles) in `ReminderSheet` with the existing `HourRangeSlider` component currently used in the home screen filter bar. Migrate the underlying data model from a 4-key 12h+AM/PM format to a 2-key 24h integer format.

## Data Model

### ReminderValue (updated)

```ts
export interface ReminderValue {
  startHour: number; // 0–23
  endHour: number;   // 0–23
  repeat: string;
}
```

### MMKV Storage Keys

| Old key | New key | Default |
|---|---|---|
| `reminder_start_h` | `reminder_start_hour` | `8` |
| `reminder_start_ampm` | _(dropped)_ | — |
| `reminder_end_h` | `reminder_end_hour` | `20` |
| `reminder_end_ampm` | _(dropped)_ | — |

Old keys are dropped with no migration (app not yet shipped).

## Component

### HourRangeSlider — relocation

Move `src/features/home/HourRangeSlider.tsx` → `src/components/HourRangeSlider.tsx`.  
Update the import in `FilterPanel.tsx`. No changes to the component itself.

Interface (unchanged):
```ts
interface HourRangeSliderProps {
  startHour: number;   // 0–23
  endHour: number;     // 0–23
  disabled?: boolean;
  onChange: (start: number, end: number) => void;
}
```

`formatHour(h: number): string` is re-exported from the same file and used wherever a human-readable time label is needed.

## ReminderSheet UI

Spin-box components (`HourPicker`, `TimeColumn`) are removed entirely. The card area is replaced with:

```
  8 AM → 8 PM              ← live range label using formatHour, accent colour
  
  ●━━━━━━━━━━━━━━━━━━━━━━━●  ← HourRangeSlider
  
  12 AM                11 PM ← track edge labels, small, muted (onFaint)
```

- The slider enforces a minimum 1-hour gap between thumbs (existing behaviour). The explicit `rangeError` guard is removed.
- Sheet `maxH` reduced from 600 → 420.
- Local state: `startHour: number`, `endHour: number` (both 0–23, initialised from props on open).
- `repeat` state and repeat-buttons row are unchanged.

## Files Changed

| File | Change |
|---|---|
| `src/components/HourRangeSlider.tsx` | Moved from `features/home/` — no code changes |
| `src/features/home/FilterPanel.tsx` | Update import path |
| `src/features/settings/ReminderSheet.tsx` | New type, new state, remove spin-box components, add slider + labels |
| `src/features/settings/SettingsScreen.tsx` | Read/write new MMKV keys, use `formatHour` for `fmtTime` display |
| `src/app/_layout.tsx` | Read `reminder_start_hour` / `reminder_end_hour` instead of 4 old keys |
| `src/notifications/reminderService.ts` | Update `scheduleReminders` signature to `{startHour, endHour, repeat}`, remove internal `to24h` call |

## Out of Scope

- No changes to the repeat options (Every day / Weekdays / Weekends).
- No changes to notification scheduling logic beyond the signature update.
- No changes to `FilterPanel` slider behaviour.
