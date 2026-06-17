# Auto-Scroll to Current Timeslot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the Home screen shows today's view, automatically scroll the list so the current hour slot is centered in the viewport — on initial app open and when the user navigates back to today from a past day.

**Architecture:** Add a `ScrollView` ref and per-slot `onLayout` tracking directly in `HomeScreen`. A single `useEffect` keyed on `dayOffset` and `scrollViewHeight` fires a deferred scroll (via `requestAnimationFrame`) to handle the async nature of React Native layout callbacks. Initial mount uses `animated: false` to avoid a jarring pan; subsequent navigations to today use `animated: true`.

**Tech Stack:** React Native `ScrollView`, `useRef`, `useState`, `useEffect`

---

## File Map

| File | Change |
|------|--------|
| `src/features/home/HomeScreen.tsx` | Add scroll ref, layout tracking refs, `scrollViewHeight` state, `isInitialMount` ref, `onLayout` on ScrollView and slot wrappers, scroll effect |

---

### Task 1: Add refs and state for scroll tracking

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Add `scrollViewRef`, `slotLayouts`, `isInitialMount`, and `scrollViewHeight` inside `HomeScreen`**

  Open `src/features/home/HomeScreen.tsx`. Inside `HomeScreen()`, after the existing `const [calendarOpen, setCalendarOpen] = useState(false);` line, add:

  ```ts
  const scrollViewRef = useRef<ScrollView>(null);
  const slotLayouts = useRef<Record<string, { y: number; height: number }>>({});
  const [scrollViewHeight, setScrollViewHeight] = useState(0);
  const isInitialMount = useRef(true);
  ```

  `useRef` and `useState` are already imported. `ScrollView` is already imported from `react-native`.

- [ ] **Step 2: Verify the app compiles without errors**

  Run:
  ```bash
  pnpm run web
  ```
  Expected: Expo dev server starts, no TypeScript/compiler errors in the terminal. Press `q` to stop.

---

### Task 2: Attach `onLayout` to the `ScrollView` and slot wrappers

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Attach `ref` and `onLayout` to the `ScrollView`**

  Find the `<ScrollView` opening tag (around line 181). Replace:

  ```tsx
  <ScrollView
    style={styles.scroll}
    contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}
  >
  ```

  With:

  ```tsx
  <ScrollView
    ref={scrollViewRef}
    style={styles.scroll}
    contentContainerStyle={{ padding: 16, gap: m.gap, paddingBottom: BottomTabInset + 40 }}
    onLayout={(e) => setScrollViewHeight(e.nativeEvent.layout.height)}
  >
  ```

- [ ] **Step 2: Wrap the `EntryCard` render with a layout-tracking `View`**

  Find the `entry` branch inside `visibleSlots.map`. Replace:

  ```tsx
  if (entry) {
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
  }
  ```

  With:

  ```tsx
  if (entry) {
    return (
      <View
        key={slot}
        onLayout={(e) => {
          slotLayouts.current[slot] = {
            y: e.nativeEvent.layout.y,
            height: e.nativeEvent.layout.height,
          };
        }}
      >
        <EntryCard
          entry={entry}
          selected={selectedSlots.has(slot)}
          selecting={isSelecting}
          onPress={() => (isSelecting ? toggleSlot(slot) : openSheet(slot, entry))}
          onLongPress={() => toggleSlot(slot)}
        />
      </View>
    );
  }
  ```

  Note: `key` moves from `EntryCard` to the outer `View` since the `View` is now the list root.

- [ ] **Step 3: Wrap the empty-slot `Pressable` render with a layout-tracking `View`**

  Find the empty-slot `return` (the `Pressable` with `key={slot}`). Replace:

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
      <View style={[styles.plusCircle, { backgroundColor: theme.colors.surfaceHi }]}>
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

  With:

  ```tsx
  return (
    <View
      key={slot}
      onLayout={(e) => {
        slotLayouts.current[slot] = {
          y: e.nativeEvent.layout.y,
          height: e.nativeEvent.layout.height,
        };
      }}
    >
      <Pressable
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
        <View style={[styles.plusCircle, { backgroundColor: theme.colors.surfaceHi }]}>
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
    </View>
  );
  ```

  Note: `key` moves to the outer `View`; `Pressable` no longer needs it.

- [ ] **Step 4: Verify the app still renders correctly**

  Run:
  ```bash
  pnpm run android
  ```
  Expected: Home screen renders all 24 slots without visual change. No errors in the terminal.

---

### Task 3: Add the scroll effect

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

- [ ] **Step 1: Add the scroll `useEffect`**

  After the existing `useEffect` block that handles `pendingSheetTime` (around line 114–120), add:

  ```ts
  useEffect(() => {
    if (dayOffset !== 0) return;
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

- [ ] **Step 2: Verify the auto-scroll on app open**

  Run on Android:
  ```bash
  pnpm run android
  ```
  Open the app. Expected: the Home screen opens and the list is already scrolled so the current hour slot (e.g. "2 PM" if it's 14:xx) is vertically centered. No animation — it should appear centered without a visible pan.

- [ ] **Step 3: Verify animated scroll when navigating back to today**

  With the app running, tap the left chevron to navigate to yesterday. Then tap the right chevron to navigate back to today. Expected: the list smoothly animates to center the current hour slot.

- [ ] **Step 4: Verify natural clamping near end of day**

  If the current time is late (e.g. 10 PM / 22:xx), navigate away and back to today. Expected: the list scrolls as far as it can without blank space below — no over-scroll, no jank.

- [ ] **Step 5: Verify empty-slots-hidden mode still works**

  Tap the eye icon to hide empty slots (only filled entries shown). Navigate away and back to today. Expected: if the current hour slot has an entry, it centers; if not, no scroll occurs (slot not in `slotLayouts` since it isn't rendered).
