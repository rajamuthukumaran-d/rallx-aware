# First-Launch UX Defaults Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change four default values so new installs start with no pre-selected category, notifications off, grid category layout, and system theme.

**Architecture:** All changes are single-line fallback-value flips in existing files. No new files, no migrations, no API changes. MMKV preferences only affect users who have never set a value; existing users with stored prefs are untouched. Seeds only run on a fresh install (when `categories` table is empty).

**Tech Stack:** React Native / Expo, MMKV (react-native-mmkv), Drizzle ORM + op-sqlite, TypeScript.

> **Note:** No test suite is configured for this project yet. Verification steps use manual app inspection instead of automated tests.

---

### Task 1: Remove default category from seeds

**Files:**
- Modify: `src/db/seeds.ts:6`

- [ ] **Step 1: Change `isDefault` for Work from `1` to `0`**

In `src/db/seeds.ts`, change line 6:

```ts
// Before
{ name: 'Work', icon: '💻', color: '#5B8DEF', defaultRating: 5, isDefault: 1, sortOrder: 0 },

// After
{ name: 'Work', icon: '💻', color: '#5B8DEF', defaultRating: 5, isDefault: 0, sortOrder: 0 },
```

- [ ] **Step 2: Verify the change**

On a fresh install (clear app data or use a new emulator), open the app → tap any time slot → confirm the New Entry sheet opens with **no activity pre-selected** (empty chip state, Save button disabled).

---

### Task 2: Disable notifications by default

**Files:**
- Modify: `src/app/_layout.tsx:111`
- Modify: `src/features/settings/SettingsScreen.tsx:35`

- [ ] **Step 1: Fix the boot-time scheduler default**

In `src/app/_layout.tsx`, change the `NotificationSetup` effect (line 111):

```ts
// Before
const isOn = on === undefined ? true : JSON.parse(on) as boolean;

// After
const isOn = on === undefined ? false : JSON.parse(on) as boolean;
```

- [ ] **Step 2: Fix the Settings toggle display default**

In `src/features/settings/SettingsScreen.tsx`, change line 35:

```ts
// Before
const reminderOn = (reminderPrefs['reminder_on'] as boolean) ?? true;

// After
const reminderOn = (reminderPrefs['reminder_on'] as boolean) ?? false;
```

- [ ] **Step 3: Verify the change**

On a fresh install (no `reminder_on` key stored in MMKV), open Settings → confirm the **Daily reminder** toggle shows **Off**. Confirm no notification channels are scheduled (check device notification settings → Rallx — no permission prompt should fire unprompted).

---

### Task 3: Default category layout to grid in New Entry sheet

**Files:**
- Modify: `src/features/home/NewEntrySheet.tsx:75`

- [ ] **Step 1: Flip the layout fallback**

In `src/features/home/NewEntrySheet.tsx`, change line 75:

```ts
// Before
const isGrid = Boolean(prefs[CAT_LAYOUT_KEY] ?? false);

// After
const isGrid = Boolean(prefs[CAT_LAYOUT_KEY] ?? true);
```

- [ ] **Step 2: Verify the change**

On a fresh install (no `new-activity-cat-layout` key in MMKV), open the New Entry sheet → confirm categories are displayed in a **wrapped grid** layout (not a horizontal scroll strip). Confirm the toggle icon in the label row shows the "list" icon (switching to list). Confirm tapping the toggle switches to scroll layout and persists across re-opens.

---

### Task 4: Default theme to System and keep accent defaults correct

**Files:**
- Modify: `src/app/_layout.tsx:143`
- Modify: `src/features/settings/SettingsScreen.tsx:156`

- [ ] **Step 1: Fix the color scheme fallback in the root layout**

In `src/app/_layout.tsx`, change line 143:

```ts
// Before
const colorScheme = (prefs['theme_colorScheme'] as ColorScheme) ?? 'dark';

// After
const colorScheme = (prefs['theme_colorScheme'] as ColorScheme) ?? 'system';
```

- [ ] **Step 2: Fix the ThemeSheet selected-value fallback in Settings**

In `src/features/settings/SettingsScreen.tsx`, change line 156:

```ts
// Before
value={(prefs['theme_colorScheme'] as ColorScheme) ?? 'dark'}

// After
value={(prefs['theme_colorScheme'] as ColorScheme) ?? 'system'}
```

- [ ] **Step 3: Verify theme default**

On a fresh install, open the app → confirm it follows the OS light/dark mode (switch OS theme and observe the app changing). Open Settings → Theme → confirm **System** has the check mark.

- [ ] **Step 4: Verify accent defaults**

On **Android** fresh install: open Settings → Accent Color → confirm the mosaic "U" button (Match System) has the selection ring. The app accent should match the device's Material You color.

On **iOS** fresh install: open Settings → Accent Color → confirm **Blue** (`#1A56DB`) is selected (the system-accent branch is Android-only; iOS falls back to `DEFAULT_ACCENT`).
