# Stats Table Sort & Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add sortable column headers and a filter bottom sheet to the stats table in StatsScreen.

**Architecture:** All logic lives in two files — `Icon.tsx` gets a new `'filter'` icon, and `StatsScreen.tsx` gets sort/filter state, a derived `displayData` memo, tappable column headers, a funnel icon button, and a `FilterSheet` component at the bottom of the file. Sort state persists to MMKV; filter resets on tab leave.

**Tech Stack:** React Native, react-native-mmkv (via `@/storage`), existing `Sheet` component, existing `Icon` component.

---

## File Map

| File | Change |
|---|---|
| `src/components/Icon.tsx` | Add `'filter'` to `IconName` union and `PATHS` record |
| `src/features/stats/StatsScreen.tsx` | Add types, state, `displayData` memo, tappable headers, funnel icon, `FilterSheet` component |

---

### Task 1: Add filter icon to Icon.tsx

**Files:**
- Modify: `src/components/Icon.tsx`

- [ ] **Step 1: Add `'filter'` to the `IconName` union type**

  In `src/components/Icon.tsx`, change the type union on lines 4-10:

  ```ts
  export type IconName =
    | 'home' | 'stats' | 'timer' | 'cal' | 'settings'
    | 'plus' | 'chevL' | 'chevR' | 'chevU' | 'chevD'
    | 'edit' | 'pause' | 'play' | 'restart' | 'stop'
    | 'close' | 'check' | 'up' | 'flame' | 'trash'
    | 'eye' | 'eyeOff'
    | 'grid' | 'list'
    | 'filter';
  ```

- [ ] **Step 2: Add the filter SVG path to `PATHS`**

  In the `PATHS` record, add after the `list` entry:

  ```ts
  filter: 'M22 3H2l8 9.46V19l4 2V12.46L22 3Z',
  ```

  The full PATHS record should end with:
  ```ts
  grid:   'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:   'M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01',
  filter: 'M22 3H2l8 9.46V19l4 2V12.46L22 3Z',
  ```

- [ ] **Step 3: Verify TypeScript is happy**

  Run:
  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | head -20
  ```

  Expected: no errors about `IconName` or `PATHS`.

---

### Task 2: Add types, state, and displayData to StatsScreen

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

- [ ] **Step 1: Add `useMemo` to React import and add `storage` import**

  Change the top imports in `StatsScreen.tsx`:

  ```ts
  import { useState, useMemo } from "react";
  import { storage } from "@/storage";
  ```

- [ ] **Step 2: Add `SortState` and `FilterState` types above `StatsScreen`**

  Add these two types right after the import block, before the `export function StatsScreen()` line:

  ```ts
  type SortState = {
    col: 'category' | 'hours' | 'pct' | 'avg' | null;
    dir: 'asc' | 'desc';
  };

  type FilterState = {
    minHours: string;
    maxHours: string;
    minAvg: string;
    maxAvg: string;
    cats: string[];
  };

  const EMPTY_FILTER: FilterState = {
    minHours: '', maxHours: '',
    minAvg: '',  maxAvg: '',
    cats: [],
  };
  ```

- [ ] **Step 3: Add sort and filter state inside `StatsScreen` component**

  Inside `StatsScreen`, after the existing `const [range, setRange] = useState(...)` line, add:

  ```ts
  const [sort, setSort] = useState<SortState>(() => {
    const raw = storage.getString('stats-sort-state');
    if (!raw) return { col: null, dir: 'asc' };
    try { return JSON.parse(raw) as SortState; } catch { return { col: null, dir: 'asc' }; }
  });
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  ```

- [ ] **Step 4: Add `handleSortPress` inside `StatsScreen`**

  After the sort/filter state declarations, add:

  ```ts
  function handleSortPress(col: SortState['col']) {
    setSort(prev => {
      let next: SortState;
      if (prev.col === col) {
        next = prev.dir === 'asc'
          ? { col, dir: 'desc' }
          : { col: null, dir: 'asc' };
      } else {
        next = { col, dir: 'asc' };
      }
      storage.set('stats-sort-state', JSON.stringify(next));
      return next;
    });
  }
  ```

- [ ] **Step 5: Add `displayData` and `hasActiveFilter` derived values**

  After the existing `const delta = ...` and `const topCatEntry = ...` lines, add:

  ```ts
  const hasActiveFilter =
    filter.minHours !== '' || filter.maxHours !== '' ||
    filter.minAvg !== ''   || filter.maxAvg !== ''   ||
    filter.cats.length > 0;

  const displayData = useMemo(() => {
    let result = [...tableData];

    if (filter.cats.length > 0) {
      result = result.filter(row => filter.cats.includes(row.cat));
    }
    const minH = filter.minHours !== '' ? parseFloat(filter.minHours) : NaN;
    const maxH = filter.maxHours !== '' ? parseFloat(filter.maxHours) : NaN;
    const minA = filter.minAvg   !== '' ? parseFloat(filter.minAvg)   : NaN;
    const maxA = filter.maxAvg   !== '' ? parseFloat(filter.maxAvg)   : NaN;
    if (!isNaN(minH)) result = result.filter(row => row.hours >= minH);
    if (!isNaN(maxH)) result = result.filter(row => row.hours <= maxH);
    if (!isNaN(minA)) result = result.filter(row => row.avg >= minA);
    if (!isNaN(maxA)) result = result.filter(row => row.avg <= maxA);

    if (sort.col !== null) {
      result = [...result].sort((a, b) => {
        let av: number | string = 0;
        let bv: number | string = 0;
        switch (sort.col) {
          case 'category':
            av = CAT[a.cat]?.name ?? '';
            bv = CAT[b.cat]?.name ?? '';
            break;
          case 'hours': av = a.hours; bv = b.hours; break;
          case 'pct':
            av = totalHours > 0 ? a.hours / totalHours : 0;
            bv = totalHours > 0 ? b.hours / totalHours : 0;
            break;
          case 'avg': av = a.avg; bv = b.avg; break;
        }
        if (typeof av === 'string') {
          return sort.dir === 'asc'
            ? av.localeCompare(bv as string)
            : (bv as string).localeCompare(av);
        }
        return sort.dir === 'asc' ? av - (bv as number) : (bv as number) - av;
      });
    }

    return result;
  }, [tableData, filter, sort, CAT, totalHours]);
  ```

---

### Task 3: Replace table header with sortable columns and funnel icon

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx`

- [ ] **Step 1: Replace the static table header `View` with sortable Pressable cells**

  Find and replace the existing table card block starting at `<View style={[cardStyle(theme), { overflow: "hidden" }]}>` through the table header:

  Replace:
  ```tsx
  <View style={[cardStyle(theme), { overflow: "hidden" }]}>
    <View style={styles.tableHeader}>
      {["Category", "Hours", "%", "Avg."].map((h, i) => (
        <Text
          key={h}
          style={[styles.tableHead, i > 0 && { textAlign: "right" }]}
        >
          {h}
        </Text>
      ))}
    </View>
  ```

  With:
  ```tsx
  <View style={[cardStyle(theme), { overflow: "hidden" }]}>
    <View style={styles.tableHeader}>
      {(
        [
          { col: 'category' as const, label: 'Category', flex: 1.6, right: false },
          { col: 'hours'    as const, label: 'Hours',    flex: 0.8, right: true  },
          { col: 'pct'      as const, label: '%',         flex: 0.8, right: true  },
          { col: 'avg'      as const, label: 'Avg.',      flex: 0.8, right: true  },
        ] as const
      ).map(({ col, label, flex, right }) => {
        const active = sort.col === col;
        return (
          <Pressable
            key={col}
            style={[
              styles.tableHeadCell,
              { flex },
              right && { justifyContent: 'flex-end' },
            ]}
            onPress={() => handleSortPress(col)}
          >
            {right && active && (
              <Icon
                name={sort.dir === 'asc' ? 'chevU' : 'chevD'}
                size={11}
                color={theme.accent}
              />
            )}
            <Text
              style={[
                styles.tableHead,
                active && { color: theme.accent },
              ]}
            >
              {label}
            </Text>
            {!right && active && (
              <Icon
                name={sort.dir === 'asc' ? 'chevU' : 'chevD'}
                size={11}
                color={theme.accent}
              />
            )}
          </Pressable>
        );
      })}
      <Pressable style={styles.filterBtn} onPress={() => setFilterOpen(true)}>
        <Icon
          name="filter"
          size={17}
          color={hasActiveFilter ? theme.accent : C.onVar}
        />
        {hasActiveFilter && (
          <View style={[styles.filterBadge, { backgroundColor: theme.accent }]} />
        )}
      </Pressable>
    </View>
  ```

- [ ] **Step 2: Replace `tableData` with `displayData` in row render**

  In the `{tableData.map((d, i) => (` line inside the same card, change it to:

  ```tsx
  {displayData.map((d, i) => (
  ```

- [ ] **Step 3: Add `FilterSheet` to the JSX, just before the closing `</View>` of `StatsScreen`**

  Just before the final `</View>` that closes the outermost `<View style={styles.container}>`:

  ```tsx
  <FilterSheet
    open={filterOpen}
    onClose={() => setFilterOpen(false)}
    filter={filter}
    onApply={setFilter}
    CAT={CAT}
    theme={theme}
  />
  ```

- [ ] **Step 4: Add new styles to the `StyleSheet.create` block**

  In the `styles` object at the bottom of the file, add after the existing `tableNum` entry:

  ```ts
  tableHeadCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  filterBtn: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  ```

---

### Task 4: Implement FilterSheet component

**Files:**
- Modify: `src/features/stats/StatsScreen.tsx` (append below `StatsScreen`)

- [ ] **Step 1: Add `TextInput` to the React Native imports**

  In the existing `import { ... } from "react-native"` block, add `TextInput`.

- [ ] **Step 2: Add `useEffect` to the React imports**

  In the existing `import { useState, useMemo } from "react"` line, add `useEffect`:

  ```ts
  import { useState, useMemo, useEffect } from "react";
  ```

- [ ] **Step 3: Add the `FilterSheet` component at the bottom of the file, after `StatsScreen`**

  Append this entire block after the closing brace of `StatsScreen` and before (or replacing) the existing `const styles = StyleSheet.create(...)` call — but keep styles after it:

  ```tsx
  function FilterSheet({
    open,
    onClose,
    filter,
    onApply,
    CAT,
    theme,
  }: {
    open: boolean;
    onClose: () => void;
    filter: FilterState;
    onApply: (f: FilterState) => void;
    CAT: Record<string, { name: string; color: string; icon: string }>;
    theme: { accent: string };
  }) {
    const [draft, setDraft] = useState<FilterState>(filter);
    const [catSearch, setCatSearch] = useState('');

    useEffect(() => {
      if (open) {
        setDraft(filter);
        setCatSearch('');
      }
    }, [open]);

    const catOptions = Object.entries(CAT)
      .filter(([id, cat]) =>
        catSearch.length > 0 &&
        cat.name.toLowerCase().includes(catSearch.toLowerCase()) &&
        !draft.cats.includes(id)
      )
      .slice(0, 6);

    return (
      <Sheet open={open} onClose={onClose} maxH={600}>
        <View style={fsStyles.header}>
          <Text style={fsStyles.title}>Filter</Text>
          <Pressable onPress={() => setDraft(EMPTY_FILTER)}>
            <Text style={[fsStyles.reset, { color: theme.accent }]}>Reset</Text>
          </Pressable>
        </View>

        <View style={fsStyles.body}>
          <Text style={fsStyles.sectionTitle}>Hours</Text>
          <View style={fsStyles.rangeRow}>
            <TextInput
              style={fsStyles.rangeInput}
              keyboardType="decimal-pad"
              value={draft.minHours}
              onChangeText={v => setDraft(d => ({ ...d, minHours: v }))}
              placeholder="—"
              placeholderTextColor={C.onFaint}
            />
            <Text style={fsStyles.rangeSep}>to</Text>
            <TextInput
              style={fsStyles.rangeInput}
              keyboardType="decimal-pad"
              value={draft.maxHours}
              onChangeText={v => setDraft(d => ({ ...d, maxHours: v }))}
              placeholder="—"
              placeholderTextColor={C.onFaint}
            />
          </View>

          <Text style={fsStyles.sectionTitle}>Avg. Productivity</Text>
          <View style={fsStyles.rangeRow}>
            <TextInput
              style={fsStyles.rangeInput}
              keyboardType="decimal-pad"
              value={draft.minAvg}
              onChangeText={v => setDraft(d => ({ ...d, minAvg: v }))}
              placeholder="—"
              placeholderTextColor={C.onFaint}
            />
            <Text style={fsStyles.rangeSep}>to</Text>
            <TextInput
              style={fsStyles.rangeInput}
              keyboardType="decimal-pad"
              value={draft.maxAvg}
              onChangeText={v => setDraft(d => ({ ...d, maxAvg: v }))}
              placeholder="—"
              placeholderTextColor={C.onFaint}
            />
          </View>

          <Text style={fsStyles.sectionTitle}>Category</Text>
          <TextInput
            style={fsStyles.searchInput}
            value={catSearch}
            onChangeText={setCatSearch}
            placeholder="🔍  Search categories..."
            placeholderTextColor={C.onFaint}
          />
          {catOptions.length > 0 && (
            <View style={fsStyles.dropdown}>
              {catOptions.map(([id, cat]) => (
                <Pressable
                  key={id}
                  style={fsStyles.dropdownItem}
                  onPress={() => {
                    setDraft(d => ({ ...d, cats: [...d.cats, id] }));
                    setCatSearch('');
                  }}
                >
                  <View style={[fsStyles.catDot, { backgroundColor: cat.color }]} />
                  <Text style={fsStyles.dropdownLabel}>{cat.icon} {cat.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {draft.cats.length > 0 && (
            <View style={fsStyles.pillRow}>
              {draft.cats.map(id => (
                <View key={id} style={[fsStyles.pill, { borderColor: theme.accent }]}>
                  <View style={[fsStyles.catDot, { backgroundColor: CAT[id]?.color ?? '#666' }]} />
                  <Text style={[fsStyles.pillLabel, { color: theme.accent }]}>
                    {CAT[id]?.name ?? 'Deleted'}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setDraft(d => ({ ...d, cats: d.cats.filter(c => c !== id) }))
                    }
                  >
                    <Text style={[fsStyles.pillX, { color: theme.accent }]}>×</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        <Pressable
          style={[fsStyles.applyBtn, { backgroundColor: theme.accent }]}
          onPress={() => { onApply(draft); onClose(); }}
        >
          <Text style={fsStyles.applyLabel}>Apply Filters</Text>
        </Pressable>
      </Sheet>
    );
  }

  const fsStyles = StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: C.outline,
    },
    title: { fontSize: 16, fontWeight: '700', color: C.onSurface },
    reset:  { fontSize: 13, fontWeight: '600' },
    body:   { paddingHorizontal: 20, paddingTop: 16, gap: 4 },
    sectionTitle: {
      fontSize: 11,
      fontWeight: '700',
      color: C.onFaint,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 6,
      marginTop: 12,
    },
    rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
    rangeInput: {
      flex: 1,
      backgroundColor: C.surfaceHi,
      borderRadius: 10,
      color: C.onSurface,
      fontSize: 14,
      fontWeight: '600',
      paddingVertical: 9,
      paddingHorizontal: 12,
      textAlign: 'center',
    },
    rangeSep: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
    searchInput: {
      backgroundColor: C.surfaceHi,
      borderRadius: 10,
      color: C.onSurface,
      fontSize: 14,
      paddingVertical: 9,
      paddingHorizontal: 12,
      marginBottom: 6,
    },
    dropdown: {
      backgroundColor: C.surfaceLow,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: C.outline,
      overflow: 'hidden',
      marginBottom: 8,
    },
    dropdownItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderBottomWidth: 1,
      borderBottomColor: C.outlineDim,
    },
    dropdownLabel: { fontSize: 14, color: C.onSurface, fontWeight: '600' },
    pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderRadius: 999,
      paddingVertical: 4,
      paddingHorizontal: 10,
      backgroundColor: 'rgba(255,255,255,0.05)',
    },
    pillLabel: { fontSize: 12, fontWeight: '700' },
    pillX:     { fontSize: 16, fontWeight: '400', lineHeight: 20 },
    catDot:    { width: 8, height: 8, borderRadius: 2.5 },
    applyBtn: {
      marginHorizontal: 20,
      marginTop: 20,
      marginBottom: 28,
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
    },
    applyLabel: { fontSize: 15, fontWeight: '700', color: '#fff' },
  });
  ```

- [ ] **Step 4: Add `Sheet` import to StatsScreen imports**

  Add to the import block at the top of `StatsScreen.tsx`:

  ```ts
  import { Sheet } from "@/components/Sheet";
  ```

- [ ] **Step 5: Verify the app compiles and test manually**

  Run:
  ```bash
  cd /Users/rajamuthukumaran/Documents/Workspace/Projects/Rallx/rallx-aware && pnpm run lint 2>&1 | head -30
  ```

  Then start the app with `pnpm start` and on the Stats tab:
  - Tap each column header — arrow appears, table reorders, persists after tab switch
  - Tapping same header twice flips ASC ↔ DESC; third tap returns to default order
  - Tap the funnel icon — filter sheet slides up
  - Enter hours range (e.g. `2` to `10`) and tap Apply — only matching rows shown, badge dot appears on funnel
  - Search a category name, select it — pill appears below search bar; tap × to remove
  - Tap Reset — all filter inputs clear
  - Close sheet via backdrop tap — unsaved draft discarded
