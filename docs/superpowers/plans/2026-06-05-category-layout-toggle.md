# Category Layout Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a grid/scroll layout toggle to the Activities section of `NewEntrySheet`, backed by a general `usePreference` hook that persists values via MMKV.

**Architecture:** Install `react-native-mmkv` and expose it through a singleton in `src/storage.ts`. Build a general `usePreference(keys?)` hook over that singleton. Wire the hook into `NewEntrySheet` to toggle between a horizontal `ScrollView` and a wrapping flex `View` for category chips.

**Tech Stack:** react-native-mmkv, React Native (Expo), TypeScript, react-native-svg (for icons)

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/storage.ts` | Create | Singleton MMKV instance |
| `src/hooks/use-preference.ts` | Create | General preference hook (read/write MMKV by key) |
| `src/components/Icon.tsx` | Modify | Add `grid` and `list` icon paths |
| `src/features/home/NewEntrySheet.tsx` | Modify | Toggle button + conditional chip layout |

> Note: No test suite is configured in this project yet (see CLAUDE.md). TDD steps are replaced with manual verification via the Expo dev server.

---

### Task 1: Install react-native-mmkv

**Files:**
- Modify: `package.json` (via pnpm)

- [ ] **Step 1: Install the package**

```bash
pnpm add react-native-mmkv
```

Expected: `react-native-mmkv` appears in `package.json` dependencies.

- [ ] **Step 2: Rebuild the native app**

MMKV is a native module — it requires a full native build. Run:

```bash
pnpm run android
```

Wait for the build to complete and the app to launch on the emulator/device before proceeding.

- [ ] **Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "feat: install react-native-mmkv for preference storage"
```

---

### Task 2: Create MMKV storage singleton

**Files:**
- Create: `src/storage.ts`

- [ ] **Step 1: Create the file**

```ts
import { MMKV } from 'react-native-mmkv';
export const storage = new MMKV();
```

This is the single MMKV instance used across the entire app. All preference reads and writes go through this export.

- [ ] **Step 2: Commit**

```bash
git add src/storage.ts
git commit -m "feat: add MMKV storage singleton"
```

---

### Task 3: Create usePreference hook

**Files:**
- Create: `src/hooks/use-preference.ts`

- [ ] **Step 1: Create the hook**

All values are serialised as JSON strings so a single MMKV getter handles every type (boolean, number, string) without type-guessing.

```ts
import { useState } from 'react';
import { storage } from '@/storage';

type PrefValue = boolean | string | number;

function readValue(key: string): PrefValue | undefined {
  const raw = storage.getString(key);
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as PrefValue;
  } catch {
    return raw;
  }
}

function readKeys(keys: string[]): Record<string, PrefValue | undefined> {
  const result: Record<string, PrefValue | undefined> = {};
  for (const key of keys) {
    result[key] = readValue(key);
  }
  return result;
}

export function usePreference(keys?: string[]) {
  const [prefs, setPrefs] = useState<Record<string, PrefValue | undefined>>(
    () => (keys ? readKeys(keys) : readKeys(storage.getAllKeys()))
  );

  const set = (key: string, value: PrefValue) => {
    storage.set(key, JSON.stringify(value));
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  return { prefs, set };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/use-preference.ts
git commit -m "feat: add usePreference hook backed by MMKV"
```

---

### Task 4: Add grid and list icons to Icon.tsx

**Files:**
- Modify: `src/components/Icon.tsx`

- [ ] **Step 1: Add icon names to the union type**

In `src/components/Icon.tsx`, find the `IconName` type (line 4). Add `'grid'` and `'list'` to the union:

```ts
export type IconName =
  | 'home' | 'stats' | 'timer' | 'cal' | 'settings'
  | 'plus' | 'chevL' | 'chevR' | 'chevU' | 'chevD'
  | 'edit' | 'pause' | 'play' | 'restart' | 'stop'
  | 'close' | 'check' | 'up' | 'flame' | 'trash'
  | 'eye' | 'eyeOff'
  | 'grid' | 'list';
```

- [ ] **Step 2: Add paths to the PATHS record**

In the `PATHS` object (after the `eyeOff` entry), add:

```ts
grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
list: 'M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01',
```

`grid` draws four 7×7 squares arranged in a 2×2 layout within the 24×24 viewBox.
`list` draws three horizontal lines with dot markers on the left (the `v.01` with `strokeLinecap="round"` renders as a small circle).

- [ ] **Step 3: Verify TypeScript compiles**

```bash
pnpm run lint
```

Expected: no errors related to Icon.

- [ ] **Step 4: Commit**

```bash
git add src/components/Icon.tsx
git commit -m "feat: add grid and list icons"
```

---

### Task 5: Wire toggle into NewEntrySheet

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

- [ ] **Step 1: Import usePreference**

At the top of `NewEntrySheet.tsx`, add the import alongside the other hooks:

```ts
import { usePreference } from '@/hooks/use-preference';
```

- [ ] **Step 2: Read the preference in the component**

Inside `NewEntrySheet` (after the existing hook calls on lines 34–36), add:

```ts
const { prefs, set } = usePreference(['new-activity-cat-layout']);
const isGrid = (prefs['new-activity-cat-layout'] ?? false) as boolean;
```

- [ ] **Step 3: Update the Activities label row**

The current label row (lines 154–159) renders the "Activities" label on the left and the hint text on the right. Replace it with a version that groups the hint and toggle button together on the right:

```tsx
<View style={styles.labelRow}>
  <Text style={styles.label}>Activities</Text>
  <View style={styles.labelRight}>
    <Text style={styles.hint}>
      {multi ? 'Drag dividers to split' : 'Tap more than one to split'}
    </Text>
    <Pressable
      onPress={() => set('new-activity-cat-layout', !isGrid)}
      style={[
        styles.layoutToggle,
        { backgroundColor: theme.accent + '22', borderColor: theme.accent + '44' },
      ]}
    >
      <Icon name={isGrid ? 'list' : 'grid'} size={15} color={theme.accent} />
    </Pressable>
  </View>
</View>
```

- [ ] **Step 4: Replace the ScrollView with a conditional layout**

The current `ScrollView` block (lines 160–174) renders chips horizontally. Replace it with:

```tsx
{isGrid ? (
  <View style={styles.chipsGrid}>
    {cats.map((c) => (
      <CategoryChip
        key={c.id}
        catObj={c}
        selected={acts.some((a) => a.cat === String(c.id))}
        onPress={() => toggleCat(String(c.id))}
      />
    ))}
  </View>
) : (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.chips}
    contentContainerStyle={{ gap: 9, paddingHorizontal: 20 }}
  >
    {cats.map((c) => (
      <CategoryChip
        key={c.id}
        catObj={c}
        selected={acts.some((a) => a.cat === String(c.id))}
        onPress={() => toggleCat(String(c.id))}
      />
    ))}
  </ScrollView>
)}
```

- [ ] **Step 5: Add the new styles**

In the `StyleSheet.create` block at the bottom of the file, add these entries after the existing `hint` style:

```ts
labelRight: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
},
layoutToggle: {
  width: 26,
  height: 26,
  borderRadius: 7,
  borderWidth: 1,
  alignItems: 'center',
  justifyContent: 'center',
},
chipsGrid: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 9,
  paddingHorizontal: 20,
},
```

Also update the existing `labelRow` style — change `alignItems: 'baseline'` to `alignItems: 'center'` so the toggle button aligns correctly:

```ts
labelRow: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 10,
},
```

- [ ] **Step 6: Verify in the app**

Start the dev server and open a time slot sheet:

```bash
pnpm run android
```

Check:
1. The Activities label row shows the grid icon button on the right
2. Tapping it switches to a wrapping grid of chips
3. The icon changes to a list icon
4. Tapping again reverts to horizontal scroll
5. Close and reopen the sheet — the layout preference is preserved
6. Kill and relaunch the app — the preference survives a restart

- [ ] **Step 7: Commit**

```bash
git add src/features/home/NewEntrySheet.tsx
git commit -m "feat(home): add grid/scroll toggle to category picker in NewEntrySheet"
```
