# Star Rating Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the gesture-based `RatingSlider` in `NewEntrySheet` with a row of 5 tappable stars.

**Architecture:** Add a `star` icon path to the existing `Icon` component, create a new `StarRating` component that renders 5 `Pressable` stars using that icon, then swap `RatingSlider` for `StarRating` in `NewEntrySheet`. The old `RatingSlider.tsx` file is deleted.

**Tech Stack:** React Native `Pressable`, `react-native-svg` (via existing `Icon` component), existing `useTheme`/`useStyles` hooks.

---

## File Map

| Action | File |
|--------|------|
| Create | `src/components/StarRating.tsx` |
| Modify | `src/features/home/NewEntrySheet.tsx` |
| Delete | `src/components/RatingSlider.tsx` |

---

### Task 1: Create StarRating component

**Files:**
- Create: `src/components/StarRating.tsx`

- [ ] **Step 1: Create `src/components/StarRating.tsx`**

```typescript
import { ThemeColors } from "@/constants/theme";
import { useStyles } from "@/hooks/use-theme";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const STAR_PATH = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

interface StarRatingProps {
  value: number;
  onChange: (v: number) => void;
  accent: string;
}

export function StarRating({ value, onChange, accent }: StarRatingProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            style={styles.starBtn}
            accessibilityLabel={`Rate ${n} out of 5`}
            accessibilityRole="button"
          >
            <Svg width={26} height={26} viewBox="0 0 24 24">
              <Path
                d={STAR_PATH}
                fill={filled ? accent : 'transparent'}
                stroke={filled ? accent : '#6c707b'}
                strokeWidth={1.5}
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (_C: ThemeColors) => StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  starBtn: {
    padding: 5,
  },
});
```

---

### Task 2: Swap RatingSlider for StarRating in NewEntrySheet

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx`

- [ ] **Step 1: Replace the import**

Remove:
```typescript
import { RatingSlider } from "@/components/RatingSlider";
```

Add:
```typescript
import { StarRating } from "@/components/StarRating";
```

- [ ] **Step 2: Replace the JSX usage**

Find the Rating section (around line 278):

```tsx
<RatingSlider value={rating} onChange={setRating} accent={theme.accent} />
```

Replace with:

```tsx
<StarRating value={rating} onChange={setRating} accent={theme.accent} />
```

---

### Task 3: Delete RatingSlider

**Files:**
- Delete: `src/components/RatingSlider.tsx`

- [ ] **Step 1: Confirm no remaining imports**

Run:
```bash
grep -r "RatingSlider" src/
```

Expected output: no results (after Task 3 is complete).

- [ ] **Step 2: Delete the file**

```bash
rm src/components/RatingSlider.tsx
```

---

### Task 4: Verify in the app

- [ ] **Step 1: Start the dev server**

```bash
pnpm start
```

- [ ] **Step 2: Open the New Entry Sheet**

Tap any hour slot on the Home screen to open the sheet.

- [ ] **Step 3: Verify star rendering**

Confirm 5 stars appear in the Rating section with the accent colour filling stars up to the current rating.

- [ ] **Step 4: Verify tap interaction**

Tap star 1 → only star 1 filled. Tap star 4 → stars 1–4 filled. Tap star 5 → all filled. Confirm the `{n} / 5` label in the header updates accordingly.

- [ ] **Step 5: Verify save round-trip**

Save an entry with a 4-star rating. Re-open the same slot. Confirm the sheet re-opens with 4 stars filled.
