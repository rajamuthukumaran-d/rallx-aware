# Auto-Scroll to Current Timeslot

**Date:** 2026-06-17
**Status:** Approved

## Summary

When the Home screen displays today's view, automatically scroll the list so the current hour slot is centered in the viewport. This triggers on initial app open and whenever the user navigates back to today from a past day.

## Behavior

- Trigger: `dayOffset === 0` (today's view)
- Scroll target: the slot matching `currentSlotTime()` (e.g. `2026-06-17T14:00:00`)
- Alignment: centered vertically in the viewport
- Near end of list: natural clamp — `scrollTo` stops at max scroll position, no special handling needed
- Animation: `animated: false` on initial mount (no jarring pan from top); `animated: true` when navigating back to today

## Implementation

### State added to `HomeScreen`

```ts
const scrollViewRef = useRef<ScrollView>(null);
const slotLayouts = useRef<Record<string, { y: number; height: number }>>({});
const [scrollViewHeight, setScrollViewHeight] = useState(0);
```

### ScrollView changes

Attach `ref` and `onLayout`:

```tsx
<ScrollView
  ref={scrollViewRef}
  onLayout={(e) => setScrollViewHeight(e.nativeEvent.layout.height)}
  ...
>
```

### Per-slot layout tracking

Wrap each slot (both `EntryCard` and empty-slot `Pressable`) in a `View` with `onLayout`:

```tsx
<View
  key={slot}
  onLayout={(e) => {
    slotLayouts.current[slot] = {
      y: e.nativeEvent.layout.y,
      height: e.nativeEvent.layout.height,
    };
  }}
>
  {/* existing slot content */}
</View>
```

### Scroll effect

```ts
const isInitialMount = useRef(true);

useEffect(() => {
  if (dayOffset !== 0) return;
  // Defer one animation frame so all onLayout callbacks have fired before reading slotLayouts.
  const frame = requestAnimationFrame(() => {
    const current = currentSlotTime();
    const layout = slotLayouts.current[current];
    if (!layout || scrollViewHeight === 0) return;
    const targetY = layout.y - scrollViewHeight / 2 + layout.height / 2;
    const animated = !isInitialMount.current;
    isInitialMount.current = false;
    scrollViewRef.current?.scrollTo({ y: Math.max(0, targetY), animated });
  });
  return () => cancelAnimationFrame(frame);
}, [dayOffset, scrollViewHeight]);
```

**Why `requestAnimationFrame`:** React Native dispatches `onLayout` asynchronously from the native layer. Without the deferral, the effect can run before slot positions are recorded in `slotLayouts`.

**Why `Math.max(0, targetY)`:** guards against early hours where centering math would produce a negative offset. The native clamp handles the bottom end.

**Why separate `isInitialMount`:** avoids a visible slide animation from slot 0 on first render; all subsequent navigations to today animate smoothly.

## Scope

- One file changed: `src/features/home/HomeScreen.tsx`
- No changes to: slot data, entry map, sheet logic, navigation, or any other component

## Out of Scope

- Auto-scroll on non-today dates (past/future days open at the top)
- Persisting scroll position across app restarts
