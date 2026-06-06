# Multi-Slot Bulk Entry — Design Spec

**Date:** 2026-06-06
**Status:** Approved

## Overview

Allow users to long-press a slot to enter selection mode, select multiple slots, then log one activity that is saved (or overwritten) across all selected slots at once.

---

## 1. Selection Mode State (`HomeScreen`)

- Add `selectedSlots: Set<string>` state (values are slot ISO time strings).
- Derive `isSelecting = selectedSlots.size > 0`.
- **Long-press** any slot (empty or filled) → adds it to `selectedSlots`, entering selection mode.
- **Long-press while already selecting** → same as tap: toggles the slot.
- **Tap while selecting** → toggles the slot in/out of `selectedSlots`.
- **Tap while not selecting** → existing single-slot sheet behaviour, unchanged.
- **Cancel** (X in SelectionBar) → clears `selectedSlots`, exiting selection mode.
- After a bulk save completes → clear `selectedSlots`.

---

## 2. Slot Visuals in Selection Mode

Both `EntryCard` and the empty-slot `Pressable` receive two new props:
- `selected: boolean`
- `onLongPress: () => void`

Visual rules:
- `selected === true` → accent-colored left border (3px) + filled checkmark icon (accent, top-right corner).
- `isSelecting && !selected` → `opacity: 0.5` so selected cards stand out.
- `isSelecting === false` → no visual change (normal state).

---

## 3. Floating Action Bar (`SelectionBar` component)

A new `SelectionBar` component, absolutely positioned at the bottom of the screen.

- Visible only when `isSelecting`.
- Bottom offset: `BottomTabInset + 12` (clears the tab bar).
- FAB is hidden (`display: none`) while `isSelecting`.

Layout (left to right):
| Element | Detail |
|---|---|
| Cancel button | X icon, clears `selectedSlots` |
| Center label | `"N slots selected"` |
| Log Activity button | Accent background, opens bulk sheet |

Props: `count: number`, `onCancel: () => void`, `onLog: () => void`.

---

## 4. Bulk Entry Sheet (`NewEntrySheet` changes)

Add an optional `entryTimes?: string[]` prop. When present, the sheet operates in bulk mode.

**Bulk mode differences:**
- Header slot label shows `"N slots"` (e.g. `"5 slots"`) instead of a single time string.
- `existingEntry` is ignored — always starts fresh with default category and default productivity.
- Save logic: for each time in `entryTimes`, call `getByEntryTime(time)` then either `updateEntry(clash.id, ...)` or `addEntry({ entryTime: time, ... })` — same overwrite pattern already used for single-slot clashes.
- After all saves complete: call `onSaved()` then `onClose()`.

**Single-slot mode:** entirely unchanged.

---

## 5. Data Flow

```
LongPress slot
  → setSelectedSlots(add slot)         [HomeScreen state]

Tap slot (while isSelecting)
  → setSelectedSlots(toggle slot)      [HomeScreen state]

Tap "Log Activity" in SelectionBar
  → open NewEntrySheet with entryTimes=[...selectedSlots]

NewEntrySheet.handleSave (bulk)
  → for each time: getByEntryTime → updateEntry or addEntry
  → onSaved() → refresh HomeScreen entries
  → onClose() + setSelectedSlots(clear)
```

---

## 6. Files Affected

| File | Change |
|---|---|
| `src/features/home/HomeScreen.tsx` | Add `selectedSlots` state, wire `onLongPress`/`selected` into cards, hide FAB during selection, render `SelectionBar` |
| `src/features/home/EntryCard.tsx` | Add `selected` + `onLongPress` props, render selection visuals |
| `src/features/home/NewEntrySheet.tsx` | Add `entryTimes?` prop, bulk save loop, adjusted header label |
| `src/features/home/SelectionBar.tsx` | New component — floating action bar |

No schema or repository changes needed.
