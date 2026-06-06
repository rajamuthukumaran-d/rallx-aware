# Multi-Slot Bulk Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow long-press on any slot to enter multi-select mode, then log one activity that is saved (or overwritten) across all selected slots at once.

**Architecture:** Selection state lives in `HomeScreen` as a `Set<string>` of ISO slot times. A new `SelectionBar` floats above the tab bar when active. `EntryCard` gains selection visuals via props. `NewEntrySheet` gains an optional `entryTimes[]` prop that triggers a bulk save loop.

**Tech Stack:** React Native, Expo Router, Drizzle ORM (op-sqlite), TypeScript, react-native-svg (Icon)

> **Note:** No test suite is configured (CLAUDE.md). Verify behaviour manually via `pnpm run android` / `pnpm run ios`.

> **Note:** Do not commit — the user handles git manually.

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `src/features/home/EntryCard.tsx` | Modify | Add `selected`, `selecting`, `onLongPress` props; render selection visuals |
| `src/features/home/SelectionBar.tsx` | Create | Floating action bar shown during selection mode |
| `src/features/home/HomeScreen.tsx` | Modify | Add `selectedSlots` state, wire selection into slot renders, hide FAB, render `SelectionBar` |
| `src/features/home/NewEntrySheet.tsx` | Modify | Add `entryTimes?` prop, bulk save loop, adjusted header |

---

## Task 1: Add selection visuals to `EntryCard`

**Files:**
- Modify: `src/features/home/EntryCard.tsx`

- [ ] **Step 1: Update the `Props` interface**

```tsx
interface Props {
  entry: EntryWithActivities;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  selecting?: boolean;
}
```

- [ ] **Step 2: Destructure new props and apply selection visuals**

Replace the entire `EntryCard` function body:

```tsx
export function EntryCard({ entry, onPress, onLongPress, selected, selecting }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const m = dm(theme.density);
  const CAT = getCatMap(cats);
  const multi = entry.activities.length > 1;
  const acts = entry.activities.map((a) => ({ cat: String(a.categoryId), ratio: a.ratio }));

  return (
    <Pressable
      style={[
        cardStyle(theme),
        { padding: m.pad, gap: 10 },
        selected && { borderLeftWidth: 3, borderLeftColor: theme.accent },
        selecting && !selected && { opacity: 0.5 },
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <View style={styles.row}>
        <Text style={styles.slot}>{slotLabel(entry.entryTime)}</Text>
        <View style={styles.rowRight}>
          {selected && (
            <View style={[styles.checkCircle, { backgroundColor: theme.accent }]}>
              <Icon name="check" size={12} strokeWidth={3} color="#fff" />
            </View>
          )}
          <ProdDots value={entry.productivity} accent={theme.accent} />
        </View>
      </View>
      <View style={styles.chips}>
        {acts.map((a, i) => {
          const c = CAT[a.cat];
          return c ? <CategoryChip key={i} catObj={c} size="sm" /> : null;
        })}
      </View>
      {multi && <RatioBar acts={acts} cats={CAT} height={20} />}
      {!!entry.note && (
        <Text style={[styles.note, { fontSize: m.noteFontSize }]}>{entry.note}</Text>
      )}
    </Pressable>
  );
}
```

- [ ] **Step 3: Update `StyleSheet.create` to add `rowRight` and `checkCircle`**

Replace the existing `styles` object:

```tsx
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slot: { fontSize: 12.5, fontWeight: '600', color: C.onVar, letterSpacing: 0.2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { color: C.onSurface, lineHeight: 20 },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
```

---

## Task 2: Create `SelectionBar` component

**Files:**
- Create: `src/features/home/SelectionBar.tsx`

- [ ] **Step 1: Create the file with full content**

```tsx
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Icon } from '@/components/Icon';
import { C, BottomTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  count: number;
  onCancel: () => void;
  onLog: () => void;
}

export function SelectionBar({ count, onCancel, onLog }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { bottom: BottomTabInset + 12, backgroundColor: C.surface }]}>
      <Pressable onPress={onCancel} style={styles.iconBtn}>
        <Icon name="close" size={22} color={C.onVar} />
      </Pressable>
      <Text style={styles.label}>
        {count} slot{count === 1 ? '' : 's'} selected
      </Text>
      <Pressable onPress={onLog} style={[styles.logBtn, { backgroundColor: theme.accent }]}>
        <Text style={styles.logTxt}>Log Activity</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: C.onSurface },
  logBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  logTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
});
```

---

## Task 3: Wire selection state into `HomeScreen`

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Add `SelectionBar` import**

At the top of the file, add:
```tsx
import { SelectionBar } from './SelectionBar';
```

- [ ] **Step 2: Add `entryTimes` to `SheetState`**

```tsx
interface SheetState {
  open: boolean;
  entryTime: string;
  label: string;
  existingEntry?: EntryWithActivities;
  entryTimes?: string[];
}
```

- [ ] **Step 3: Add `selectedSlots` state and helpers inside `HomeScreen`**

After the existing `useState` / `useMemo` declarations:

```tsx
const [selectedSlots, setSelectedSlots] = useState<Set<string>>(new Set());
const isSelecting = selectedSlots.size > 0;

const toggleSlot = (slot: string) =>
  setSelectedSlots((prev) => {
    const next = new Set(prev);
    next.has(slot) ? next.delete(slot) : next.add(slot);
    return next;
  });

const clearSelection = () => setSelectedSlots(new Set());
```

- [ ] **Step 4: Add `openBulkSheet` helper**

After the existing `openSheet` helper:

```tsx
const openBulkSheet = () => {
  const times = [...selectedSlots].sort();
  setSheet({
    open: true,
    entryTime: times[0] ?? '',
    label: `${times.length} slot${times.length === 1 ? '' : 's'}`,
    entryTimes: times,
  });
};
```

- [ ] **Step 5: Update `EntryCard` renders to pass selection props**

Inside `visibleSlots.map`, replace the `EntryCard` return:

```tsx
return (
  <EntryCard
    key={slot}
    entry={entry}
    selected={selectedSlots.has(slot)}
    selecting={isSelecting}
    onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot, entry))}
    onLongPress={() => toggleSlot(slot)}
  />
);
```

- [ ] **Step 6: Update empty-slot renders to pass selection props**

Replace the empty-slot `Pressable` return:

```tsx
return (
  <Pressable
    key={slot}
    onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot))}
    onLongPress={() => toggleSlot(slot)}
    style={[
      cardStyle(theme),
      styles.emptySlot,
      selectedSlots.has(slot) && {
        borderColor: theme.accent,
        borderWidth: 2,
        borderStyle: 'solid',
      },
      isSelecting && !selectedSlots.has(slot) && { opacity: 0.5 },
    ]}
  >
    <View style={[styles.plusCircle, { backgroundColor: C.surfaceHi }]}>
      {selectedSlots.has(slot) ? (
        <Icon name="check" size={20} color={theme.accent} />
      ) : (
        <Icon name="plus" size={20} color={theme.accent} />
      )}
    </View>
    <View style={{ gap: 3 }}>
      <Text style={styles.emptyTime}>{slotLabel(slot)}</Text>
      <Text style={styles.emptyHint}>Nothing logged yet — tap to add</Text>
    </View>
  </Pressable>
);
```

- [ ] **Step 7: Replace FAB with conditional FAB + SelectionBar**

Replace:
```tsx
<Pressable
  onPress={handleFab}
  style={[styles.fab, { backgroundColor: theme.accent }]}
>
  <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
</Pressable>
```

With:
```tsx
{!isSelecting && (
  <Pressable
    onPress={handleFab}
    style={[styles.fab, { backgroundColor: theme.accent }]}
  >
    <Icon name="plus" size={28} strokeWidth={2.4} color="#fff" />
  </Pressable>
)}
{isSelecting && (
  <SelectionBar
    count={selectedSlots.size}
    onCancel={clearSelection}
    onLog={openBulkSheet}
  />
)}
```

- [ ] **Step 8: Pass `entryTimes` to `NewEntrySheet` and clear selection on save**

Replace the `NewEntrySheet` render:

```tsx
<NewEntrySheet
  open={sheet.open}
  onClose={() => setSheet(CLOSED_SHEET)}
  entryTime={sheet.entryTime}
  slotLabel={sheet.label}
  existingEntry={sheet.existingEntry}
  entryTimes={sheet.entryTimes}
  onSaved={async () => {
    await refresh();
    clearSelection();
  }}
/>
```

---

## Task 4: Add bulk save to `NewEntrySheet`

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

- [ ] **Step 1: Add `entryTimes` to the `Props` interface**

```tsx
interface Props {
  open: boolean;
  onClose: () => void;
  entryTime: string;
  slotLabel: string;
  existingEntry?: EntryWithActivities;
  onSaved: () => Promise<void>;
  entryTimes?: string[];
}
```

- [ ] **Step 2: Destructure `entryTimes` and derive `isBulk`**

Update the function signature and add the derived value after `isEdit`:

```tsx
export function NewEntrySheet({
  open,
  onClose,
  entryTime,
  slotLabel,
  existingEntry,
  onSaved,
  entryTimes,
}: Props) {
```

After `const isEdit = !!existingEntry;`:

```tsx
const isBulk = (entryTimes?.length ?? 0) > 0;
```

- [ ] **Step 3: Use `isBulk` in the init `useEffect` to ignore existing entry**

Replace the existing `useEffect`:

```tsx
useEffect(() => {
  if (open) {
    const existing = isBulk ? undefined : existingEntry;
    setActs(buildInitActs(existing, cats, defaultCatId));
    setProd(buildInitProd(existing, cats, defaultCatId));
    setNote(existing?.note ?? '');
  }
}, [open, entryTime, entryTimes, existingEntry, cats, defaultCatId, isBulk]);
```

- [ ] **Step 4: Replace `handleSave` with bulk-aware version**

```tsx
const handleSave = async () => {
  if (acts.length === 0 || saving) return;
  setSaving(true);
  try {
    const activities = acts.map((a) => ({
      categoryId: parseInt(a.cat, 10),
      ratio: a.ratio,
    }));
    if (isBulk) {
      for (const time of entryTimes!) {
        const clash = await getByEntryTime(time);
        if (clash) {
          await updateEntry(clash.id, { note, productivity: prod, activities });
        } else {
          await addEntry({ entryTime: time, note, productivity: prod, source: 'manual', activities });
        }
      }
    } else if (isEdit) {
      await updateEntry(existingEntry!.id, { note, productivity: prod, activities });
    } else {
      const clash = await getByEntryTime(entryTime);
      if (clash) {
        await updateEntry(clash.id, { note, productivity: prod, activities });
      } else {
        await addEntry({ entryTime, note, productivity: prod, source: 'manual', activities });
      }
    }
    await onSaved();
    onClose();
  } finally {
    setSaving(false);
  }
};
```

- [ ] **Step 5: Update save button label for bulk mode**

Replace the save button `<Text>`:

```tsx
<Text style={styles.saveTxt}>
  {saving
    ? 'Saving…'
    : isBulk
    ? `Save to ${entryTimes!.length} Slot${entryTimes!.length === 1 ? '' : 's'}`
    : isEdit
    ? 'Update Entry'
    : 'Save Entry'}
</Text>
```

- [ ] **Step 6: Hide delete button in bulk mode**

```tsx
{isEdit && !isBulk && (
  <Pressable onPress={handleDelete} style={styles.deleteBtn}>
    <Icon name="trash" size={16} color="#F45B8B" />
    <Text style={[styles.deleteTxt, { color: C.error }]}>
      Delete entry
    </Text>
  </Pressable>
)}
```
