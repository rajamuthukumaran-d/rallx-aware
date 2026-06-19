---
title: Star Rating — Replace RatingSlider
date: 2026-06-17
status: approved
---

## Goal

Replace the gesture-based horizontal `RatingSlider` in the New Entry Sheet with a row of 5 tappable stars.

## Scope

- `src/components/RatingSlider.tsx` → replaced by `src/components/StarRating.tsx`
- `src/components/Icon.tsx` → add `star` icon path
- `src/features/home/NewEntrySheet.tsx` → swap import and usage

`DayDetailSheet.tsx` uses `RatingDots` (not `RatingSlider`) — no change needed there.

## Component: StarRating

**Props:** `value: number`, `onChange: (v: number) => void`, `accent: string`

**Interaction:** Tap-only. Tapping star N sets `rating = N`. No swipe, no deselect (rating stays 1–5).

**Visual:**
- 5 stars in a horizontal row, evenly spaced
- Each star: ~36 pt touch target, ~22 pt star glyph
- Filled (1 through `value`): `accent` fill, no stroke
- Empty (`value+1` through 5): `C.surfaceHi` fill, `C.outline` stroke
- Uses the `star` SVG path added to `Icon.tsx`

**Header row stays unchanged:** `Rating — {value} / 5` label remains above the stars.

## Icon addition

Add `star` to `PATHS` in `Icon.tsx`:

```
star: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'
```

## What does NOT change

- Data model: rating is still integer 1–5
- `buildInitRating` logic in `NewEntrySheet.tsx`
- All save/update paths
- `RatingDots` component (used in calendar, stats)
