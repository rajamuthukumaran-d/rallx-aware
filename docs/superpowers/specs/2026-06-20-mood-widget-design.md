# Mood Widget — Design Spec

**Date:** 2026-06-20  
**Branch:** feat/mood-widget  
**Status:** Approved

---

## Overview

An Android home-screen widget that displays today's average mood as an SVG-derived emoji. The emoji set comes from `assets/images/icons/emojis/Widgets/` (8 style families, ratings 0–5). The user picks a style when adding the widget; tapping the widget opens the app's NewEntrySheet for the current hour slot.

---

## Architecture

Five self-contained layers:

| Layer | Location |
|---|---|
| Asset pipeline | `scripts/convert-widget-emojis.js` |
| Config plugin | `plugins/with-mood-widget.ts` + `app.json` |
| Native widget | Kotlin + XML (injected by plugin into `android/`) |
| JS→Native bridge | `src/native/WidgetBridge.ts` + Kotlin (injected by plugin) |
| App integration | `src/db/EntryContext.tsx`, `src/features/home/HomeScreen.tsx` |

**Data flow:**
```
User edits entry
  → EntryContext mutation completes
  → syncWidget(): getAvgRatingByRange(today) → Math.round(avg)
  → WidgetBridge.updateWidgetData(avgRating, date)
  → Android SharedPreferences ("widget_prefs")
  → MoodWidgetProvider.onUpdate() reads prefs → selects PNG drawable → renders widget
```

---

## 1. Asset Pipeline

### Script: `scripts/convert-widget-emojis.js`

- **Tool:** `@resvg/resvg-js` (pure Rust/WASM, no system dependencies)
- **Dev dependency:** `@resvg/resvg-js`

**Input → Output:**
```
assets/images/icons/emojis/Widgets/{1-8}/{0-5}.svg
  → android/app/src/main/res/drawable/widget_emoji_{style}_{rating}.png

assets/images/icons/emojis/Widgets/zzz.svg
  → android/app/src/main/res/drawable/widget_emoji_zzz.png
```

- Output size: **192×192px** into `res/drawable/` (single density folder; Android scales correctly for a 2×2 widget)
- Script iterates styles 1–8, ratings 0–5. Skips missing files silently (styles 3, 4, 7, 8 have no `0.svg`).
- Always converts `zzz.svg` at the root.

**Zero-emoji fallback per style:**
- Styles with `0.svg` (1, 2, 5, 6): use `widget_emoji_{style}_0` for empty state
- Styles without `0.svg` (3, 4, 7, 8): use `widget_emoji_zzz` for empty state

This fallback logic lives in Kotlin, not in the script. The script simply skips files that don't exist.

**When it runs:** The config plugin calls `execSync('node scripts/convert-widget-emojis.js')` as its first step during `expo prebuild`. PNGs are regenerated on every prebuild.

---

## 2. Expo Config Plugin

**File:** `plugins/with-mood-widget.ts`  
**Registration:** Add `"./plugins/with-mood-widget"` to the `plugins` array in `app.json`

The plugin performs these steps in order:

### Step 1 — Run asset pipeline
```typescript
execSync('node scripts/convert-widget-emojis.js', { stdio: 'inherit' });
```

### Step 2 — Write XML resources
Via `withDangerousMod` targeting `android`:

- **`res/xml/mood_widget_info.xml`**
  - `minWidth` / `minHeight`: 110dp (2×2 minimum)
  - `updatePeriodMillis`: 1800000 (30 min — Android's enforced minimum)
  - `configure`: `com.rallx.aware.MoodWidgetConfigActivity`
  - `previewImage`: `@drawable/widget_emoji_1_3` (style 1, neutral mood)

- **`res/layout/mood_widget.xml`**
  - Root: `RelativeLayout` with `@drawable/widget_bg` background
  - Child: `ImageView` id `widget_emoji_image`, 80dp × 80dp, centered

- **`res/drawable/widget_bg.xml`**
  - Shape drawable: rectangle, 16dp corner radius, fill `?android:attr/colorBackground`

### Step 3 — Write Kotlin files
Via `withDangerousMod` targeting `android`, written to `android/app/src/main/kotlin/com/rallx/aware/`:

- `MoodWidgetProvider.kt`
- `MoodWidgetConfigActivity.kt`
- `WidgetBridgeModule.kt`
- `WidgetBridgePackage.kt`

### Step 4 — Modify `AndroidManifest.xml`
Via `withAndroidManifest`:

```xml
<!-- Widget provider -->
<receiver
  android:name=".MoodWidgetProvider"
  android:exported="true">
  <intent-filter>
    <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
    <action android:name="android.intent.action.DATE_CHANGED" />
  </intent-filter>
  <meta-data
    android:name="android.appwidget.provider"
    android:resource="@xml/mood_widget_info" />
</receiver>

<!-- Style config activity -->
<activity
  android:name=".MoodWidgetConfigActivity"
  android:exported="true"
  android:theme="@android:style/Theme.DeviceDefault">
  <intent-filter>
    <action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" />
  </intent-filter>
</activity>
```

### Step 5 — Modify `MainApplication.kt`
Via `withMainApplication`:
- Insert `import com.rallx.aware.WidgetBridgePackage` with the other imports
- Insert `packages.add(WidgetBridgePackage())` immediately before `return packages` in `getPackages()`

---

## 3. Native Kotlin Widget

### `MoodWidgetProvider.kt`

Extends `AppWidgetProvider`. Key logic in `onUpdate()`:

```
prefs = getSharedPreferences("widget_prefs", MODE_PRIVATE)
avgRating = prefs.getInt("widget_avg_rating", 0)
storedDate = prefs.getString("widget_date", "") ?: ""
style = prefs.getInt("widget_style", 1)
today = LocalDate.now().toString()  // "YYYY-MM-DD"

effectiveRating = if (storedDate == today) avgRating else 0

drawableName = when {
  effectiveRating == 0 && style in listOf(1, 2, 5, 6) -> "widget_emoji_${style}_0"
  effectiveRating == 0 -> "widget_emoji_zzz"
  else -> "widget_emoji_${style}_${effectiveRating.coerceIn(1, 5)}"
}

drawableId = resources.getIdentifier(drawableName, "drawable", context.packageName)
views = RemoteViews(context.packageName, R.layout.mood_widget)
views.setImageViewResource(R.id.widget_emoji_image, drawableId)

// Tap intent → deep link to current hour slot
slotTime = currentHourSlot()  // "YYYY-MM-DDTHH:00:00"
intent = Intent(Intent.ACTION_VIEW, Uri.parse("rallxaware:///?entryTime=$slotTime"))
pendingIntent = PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
views.setOnClickPendingIntent(R.id.widget_emoji_image, pendingIntent)

appWidgetManager.updateAppWidget(appWidgetId, views)
```

Also handles `DATE_CHANGED` broadcast in `onReceive()` by calling `onUpdate()` — ensures the widget resets to empty state at midnight.

### `MoodWidgetConfigActivity.kt`

- `android.app.Activity` with `android:theme="@android:style/Theme.DeviceDefault"` (inherits system dark/light; no appcompat dependency needed)
- Reads `appWidgetId` from `Intent.extras`
- Shows a horizontal `RecyclerView` with 8 style cards
- Each card: `ImageView` showing `widget_emoji_{style}_3` (middle/neutral emoji as preview)
- On style tap:
  - Writes `widget_style = selectedStyle` to `"widget_prefs"` SharedPreferences
  - Calls `MoodWidgetProvider().onUpdate(...)` to trigger immediate redraw
  - `setResult(RESULT_OK, Intent().putExtra(EXTRA_APPWIDGET_ID, appWidgetId))`
  - `finish()`
- `setResult(RESULT_CANCELED)` in `onCreate` before user confirms (required by Android widget spec)

### Widget layout

**`mood_widget.xml`:**
```xml
<RelativeLayout
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/widget_bg"
  android:padding="8dp">

  <ImageView
    android:id="@+id/widget_emoji_image"
    android:layout_width="80dp"
    android:layout_height="80dp"
    android:layout_centerInParent="true"
    android:scaleType="fitCenter" />

</RelativeLayout>
```

**`widget_bg.xml`:** Rectangle shape, `?android:attr/colorBackground`, 16dp corners.

---

## 4. JS→Native Bridge

### Kotlin — `WidgetBridgeModule.kt`

```kotlin
class WidgetBridgeModule(reactContext: ReactApplicationContext)
  : ReactContextBaseJavaModule(reactContext) {

  override fun getName() = "WidgetBridge"

  // avgRating is Double because React Native's JS bridge passes all numbers as Double
  @ReactMethod
  fun updateWidgetData(avgRating: Double, date: String) {
    val ctx = reactApplicationContext
    ctx.getSharedPreferences("widget_prefs", Context.MODE_PRIVATE)
      .edit()
      .putInt("widget_avg_rating", avgRating.toInt())
      .putString("widget_date", date)
      .apply()

    // Force widget redraw
    val manager = AppWidgetManager.getInstance(ctx)
    val ids = manager.getAppWidgetIds(ComponentName(ctx, MoodWidgetProvider::class.java))
    if (ids.isNotEmpty()) {
      val intent = Intent(ctx, MoodWidgetProvider::class.java).apply {
        action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
        putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      }
      ctx.sendBroadcast(intent)
    }
  }
}
```

### Kotlin — `WidgetBridgePackage.kt`

Standard `ReactPackage` returning `listOf(WidgetBridgeModule(reactContext))`.

### TypeScript — `src/native/WidgetBridge.ts`

```typescript
import { NativeModules, Platform } from 'react-native';

const { WidgetBridge } = NativeModules;

export function updateWidgetData(avgRating: number, date: string): void {
  if (Platform.OS !== 'android') return;
  WidgetBridge?.updateWidgetData(avgRating, date);
}
```

---

## 5. App Integration

### `src/db/EntryContext.tsx`

Add a `syncWidget()` helper and call it after every mutation:

```typescript
async function syncWidget(): Promise<void> {
  const today = localDateISO(new Date());
  const avg = await getAvgRatingByRange(`${today}T00:00:00`, `${today}T23:59:59`);
  updateWidgetData(avg == null ? 0 : Math.round(avg), today);
}
```

Wrap each mutation:
```typescript
const addEntry = async (data) => { const r = await repo.insert(data); await syncWidget(); return r; };
const updateEntry = async (id, data) => { await repo.update(id, data); await syncWidget(); };
const removeEntry = async (id) => { await repo.remove(id); await syncWidget(); };
```

`syncWidget` is fire-and-forget safe — errors are swallowed (widget not updating is non-critical).

### `src/features/home/HomeScreen.tsx`

Add deep-link handling for widget tap:

```typescript
const { entryTime: widgetEntryTime } = useLocalSearchParams<{ entryTime?: string }>();
const handledWidgetParam = useRef<string | undefined>(undefined);

useEffect(() => {
  if (!widgetEntryTime || widgetEntryTime === handledWidgetParam.current) return;
  handledWidgetParam.current = widgetEntryTime;

  const open = async () => {
    const existing = await getByEntryTime(widgetEntryTime);
    setSheet({
      open: true,
      entryTime: widgetEntryTime,
      label: slotLabel(widgetEntryTime),
      existingEntry: existing,
    });
  };
  open();
}, [widgetEntryTime]);
```

---

## Emoji Mapping Summary

| State | Styles 1, 2, 5, 6 | Styles 3, 4, 7, 8 |
|---|---|---|
| No entries today | `widget_emoji_{s}_0` | `widget_emoji_zzz` |
| Avg rounds to 1 | `widget_emoji_{s}_1` | `widget_emoji_{s}_1` |
| Avg rounds to 2 | `widget_emoji_{s}_2` | `widget_emoji_{s}_2` |
| Avg rounds to 3 | `widget_emoji_{s}_3` | `widget_emoji_{s}_3` |
| Avg rounds to 4 | `widget_emoji_{s}_4` | `widget_emoji_{s}_4` |
| Avg rounds to 5 | `widget_emoji_{s}_5` | `widget_emoji_{s}_5` |
| Data stale (yesterday) | same as no entries | same as no entries |

---

## Files Created / Modified

### New files
| File | Purpose |
|---|---|
| `scripts/convert-widget-emojis.js` | SVG→PNG build script |
| `plugins/with-mood-widget.ts` | Expo config plugin |
| `src/native/WidgetBridge.ts` | JS bridge API |

### Modified files
| File | Change |
|---|---|
| `app.json` | Add plugin to `plugins` array |
| `package.json` | Add `@resvg/resvg-js` dev dependency |
| `src/db/EntryContext.tsx` | Call `syncWidget()` after mutations |
| `src/features/home/HomeScreen.tsx` | Handle `entryTime` deep-link param |

### Android files (injected by plugin, not committed)
- `res/xml/mood_widget_info.xml`
- `res/layout/mood_widget.xml`
- `res/drawable/widget_bg.xml`
- `res/drawable/widget_emoji_*.png` (generated by script)
- `kotlin/com/rallx/aware/MoodWidgetProvider.kt`
- `kotlin/com/rallx/aware/MoodWidgetConfigActivity.kt`
- `kotlin/com/rallx/aware/WidgetBridgeModule.kt`
- `kotlin/com/rallx/aware/WidgetBridgePackage.kt`

---

## Out of Scope

- iOS widget (deferred to v1.1 per PRD)
- Widget resize beyond 2×2
- Multiple widget instances with different styles (all instances share one style stored in SharedPreferences)
- Real-time widget updates without the app being open
