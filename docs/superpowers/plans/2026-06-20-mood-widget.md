# Mood Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a 2×2 Android home-screen widget that shows today's average mood emoji, lets the user pick from 8 emoji styles, and opens the NewEntrySheet for the current hour when tapped.

**Architecture:** A config plugin generates all native Android files (Kotlin + XML + PNGs) into `android/` during `expo prebuild`. A thin JS→native bridge writes today's average rating to Android SharedPreferences after every entry mutation, and the Kotlin `AppWidgetProvider` reads it to select the correct PNG emoji drawable. Tapping the widget sends a deep link (`rallxaware:///?entryTime=…`) that the HomeScreen handles to auto-open the NewEntrySheet.

**Tech Stack:** `@resvg/resvg-js` (SVG→PNG), `@expo/config-plugins`, Kotlin, React Native NativeModule, expo-router deep links, Android `AppWidgetProvider` + `SharedPreferences`

**Spec:** `docs/superpowers/specs/2026-06-20-mood-widget-design.md`

## Global Constraints

- Android-only feature; all JS bridge calls must be no-ops on other platforms.
- App targets Android API 26+ — use `java.time.*` APIs freely, no `Calendar` hacks.
- Package name: `com.rallx.aware`; Kotlin files go in `android/app/src/main/kotlin/com/rallx/aware/`.
- `android/` is gitignored — the config plugin must regenerate everything from scratch on every `expo prebuild`.
- Never import `@resvg/resvg-js` in app code — it is a Node.js dev tool used only in the build script.
- Styles 1, 2, 5, 6 have `0.svg` for the empty state; styles 3, 4, 7, 8 fall back to `zzz.svg` (in the Widgets root).
- Run `pnpm run android` (not `expo run:android` nor `npm`) to build.
- No test suite exists — verification is done by running the app on a device or emulator.

---

## Task 1: SVG→PNG Conversion Script

**Files:**
- Create: `scripts/convert-widget-emojis.js`
- Modify: `package.json` (add `@resvg/resvg-js`)

**Interfaces:**
- Produces: `android/app/src/main/res/drawable/widget_emoji_{style}_{rating}.png` for all existing SVGs, plus `widget_emoji_zzz.png`

- [ ] **Step 1: Install `@resvg/resvg-js` as a dev dependency**

```bash
pnpm add -D @resvg/resvg-js
```

Expected output: `devDependencies` in `package.json` gains `"@resvg/resvg-js": "^2.6.2"` (or latest).

- [ ] **Step 2: Create the conversion script**

Create `scripts/convert-widget-emojis.js`:

```js
// @ts-check
const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SVG_DIR = path.join(ROOT, 'assets', 'images', 'icons', 'emojis', 'Widgets');
const OUT_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable');
const SIZE = 192;

fs.mkdirSync(OUT_DIR, { recursive: true });

let converted = 0;

function convert(inputPath, outputName) {
  if (!fs.existsSync(inputPath)) return;
  const svg = fs.readFileSync(inputPath);
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } });
  const png = resvg.render().asPng();
  fs.writeFileSync(path.join(OUT_DIR, outputName), png);
  console.log(`✓ ${outputName}`);
  converted++;
}

for (let style = 1; style <= 8; style++) {
  for (let rating = 0; rating <= 5; rating++) {
    convert(
      path.join(SVG_DIR, String(style), `${rating}.svg`),
      `widget_emoji_${style}_${rating}.png`
    );
  }
}

convert(path.join(SVG_DIR, 'zzz.svg'), 'widget_emoji_zzz.png');

console.log(`\nDone: ${converted} PNGs written to ${OUT_DIR}`);
```

- [ ] **Step 3: Run the script manually to verify it works**

The `android/` directory must exist for this step. If it doesn't, run `pnpm run android` first to trigger prebuild, then `Ctrl+C`, then run the script.

```bash
node scripts/convert-widget-emojis.js
```

Expected output: Lines like `✓ widget_emoji_1_0.png` … `✓ widget_emoji_zzz.png` followed by `Done: N PNGs written to …`. Check a few exist:

```bash
ls android/app/src/main/res/drawable/widget_emoji_1_*.png
ls android/app/src/main/res/drawable/widget_emoji_zzz.png
```

- [ ] **Step 4: Commit**

```bash
git add scripts/convert-widget-emojis.js package.json pnpm-lock.yaml
git commit -m "feat: add SVG-to-PNG build script for widget emojis"
```

---

## Task 2: Expo Config Plugin

**Files:**
- Create: `plugins/with-mood-widget.ts`
- Modify: `app.json` (add plugin to `plugins` array)

**Interfaces:**
- Consumes: `scripts/convert-widget-emojis.js` (Task 1)
- Produces (into `android/` at prebuild time):
  - `res/xml/mood_widget_info.xml`
  - `res/layout/mood_widget.xml`
  - `res/drawable/widget_bg_light.xml`, `res/drawable/widget_bg_night.xml`
  - `kotlin/com/rallx/aware/MoodWidgetProvider.kt`
  - `kotlin/com/rallx/aware/MoodWidgetConfigActivity.kt`
  - `kotlin/com/rallx/aware/WidgetBridgeModule.kt`
  - `kotlin/com/rallx/aware/WidgetBridgePackage.kt`
  - AndroidManifest entries for the receiver and config activity
  - `MainApplication.kt` gains `packages.add(WidgetBridgePackage())`

- [ ] **Step 1: Create `plugins/with-mood-widget.ts`**

```bash
mkdir -p plugins
```

Create `plugins/with-mood-widget.ts` with the full content below. Read it carefully — each section has a comment marking what it does.

```typescript
import type { ConfigPlugin } from '@expo/config-plugins';
import {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} from '@expo/config-plugins';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

// ─── helpers ────────────────────────────────────────────────────────────────

function writeFile(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

// ─── XML resources ──────────────────────────────────────────────────────────

function writeXmlResources(platformRoot: string) {
  const xmlDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'xml');
  const layoutDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'layout');
  const drawableDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'drawable');

  writeFile(
    path.join(xmlDir, 'mood_widget_info.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:minWidth="110dp"
  android:minHeight="110dp"
  android:updatePeriodMillis="1800000"
  android:initialLayout="@layout/mood_widget"
  android:configure="com.rallx.aware.MoodWidgetConfigActivity"
  android:previewImage="@drawable/widget_emoji_1_3"
  android:resizeMode="none"
  android:widgetCategory="home_screen" />
`
  );

  writeFile(
    path.join(layoutDir, 'mood_widget.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/widget_container"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:padding="8dp">

  <ImageView
    android:id="@+id/widget_emoji_image"
    android:layout_width="80dp"
    android:layout_height="80dp"
    android:layout_centerInParent="true"
    android:scaleType="fitCenter" />

</RelativeLayout>
`
  );

  writeFile(
    path.join(drawableDir, 'widget_bg_light.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
  android:shape="rectangle">
  <corners android:radius="16dp" />
  <solid android:color="#F0F4F8" />
</shape>
`
  );

  writeFile(
    path.join(drawableDir, 'widget_bg_night.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
  android:shape="rectangle">
  <corners android:radius="16dp" />
  <solid android:color="#1A1A2E" />
</shape>
`
  );
}

// ─── Kotlin files ────────────────────────────────────────────────────────────

function writeKotlinFiles(platformRoot: string) {
  const ktDir = path.join(
    platformRoot,
    'app', 'src', 'main', 'kotlin', 'com', 'rallx', 'aware'
  );

  // MoodWidgetProvider.kt
  writeFile(
    path.join(ktDir, 'MoodWidgetProvider.kt'),
    `package com.rallx.aware

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.widget.RemoteViews

class MoodWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (widgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, widgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == Intent.ACTION_DATE_CHANGED) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, MoodWidgetProvider::class.java)
            )
            onUpdate(context, manager, ids)
        }
    }

    companion object {
        private val STYLES_WITH_ZERO = setOf(1, 2, 5, 6)

        fun updateWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            widgetId: Int
        ) {
            val prefs = context.getSharedPreferences("widget_prefs", Context.MODE_PRIVATE)
            val avgRating = prefs.getInt("widget_avg_rating", 0)
            val storedDate = prefs.getString("widget_date", "") ?: ""
            val style = prefs.getInt("widget_style", 1)
            val today = java.time.LocalDate.now().toString()

            val effectiveRating = if (storedDate == today) avgRating else 0

            val drawableName = when {
                effectiveRating == 0 && style in STYLES_WITH_ZERO ->
                    "widget_emoji_\${style}_0"
                effectiveRating == 0 -> "widget_emoji_zzz"
                else -> "widget_emoji_\${style}_\${effectiveRating.coerceIn(1, 5)}"
            }

            val drawableId = context.resources.getIdentifier(
                drawableName, "drawable", context.packageName
            )

            val views = RemoteViews(context.packageName, R.layout.mood_widget)

            if (drawableId != 0) {
                views.setImageViewResource(R.id.widget_emoji_image, drawableId)
            }

            // Adaptive background (light / dark)
            val nightFlags =
                context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
            val bgName = if (nightFlags == Configuration.UI_MODE_NIGHT_YES)
                "widget_bg_night" else "widget_bg_light"
            val bgRes = context.resources.getIdentifier(bgName, "drawable", context.packageName)
            if (bgRes != 0) {
                views.setInt(R.id.widget_container, "setBackgroundResource", bgRes)
            }

            // Tap → deep link to current hour slot
            val slotTime = currentHourSlot()
            val tapIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("rallxaware:///?entryTime=\$slotTime")
            )
            val pending = android.app.PendingIntent.getActivity(
                context, 0, tapIntent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or
                    android.app.PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_container, pending)

            appWidgetManager.updateAppWidget(widgetId, views)
        }

        private fun currentHourSlot(): String {
            val now = java.time.LocalDateTime.now()
            return "\${now.toLocalDate()}T\${String.format("%02d", now.hour)}:00:00"
        }
    }
}
`
  );

  // MoodWidgetConfigActivity.kt
  writeFile(
    path.join(ktDir, 'MoodWidgetConfigActivity.kt'),
    `package com.rallx.aware

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.widget.*

class MoodWidgetConfigActivity : Activity() {

    private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Required: set CANCELED until user confirms
        setResult(RESULT_CANCELED)

        appWidgetId = intent.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish()
            return
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(32, 64, 32, 64)
        }

        root.addView(TextView(this).apply {
            text = "Choose Widget Style"
            textSize = 18f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 32)
        })

        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(16, 16, 16, 16)
        }

        for (style in 1..8) {
            val previewRes = resources.getIdentifier(
                "widget_emoji_\${style}_3", "drawable", packageName
            )
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(16, 16, 16, 16)
            }
            val cardParams = LinearLayout.LayoutParams(200, 240).apply {
                setMargins(8, 0, 8, 0)
            }

            val img = ImageView(this).apply {
                if (previewRes != 0) setImageResource(previewRes)
                scaleType = ImageView.ScaleType.FIT_CENTER
            }
            card.addView(img, LinearLayout.LayoutParams(120, 120))

            card.addView(TextView(this).apply {
                text = "Style \$style"
                gravity = Gravity.CENTER
                textSize = 12f
                setPadding(0, 8, 0, 0)
            })

            card.setOnClickListener { onStyleSelected(style) }
            row.addView(card, cardParams)
        }

        val scroll = HorizontalScrollView(this)
        scroll.addView(row)
        root.addView(scroll)
        setContentView(root)
    }

    private fun onStyleSelected(style: Int) {
        getSharedPreferences("widget_prefs", Context.MODE_PRIVATE)
            .edit()
            .putInt("widget_style", style)
            .apply()

        val manager = AppWidgetManager.getInstance(this)
        MoodWidgetProvider.updateWidget(this, manager, appWidgetId)

        setResult(
            RESULT_OK,
            Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        )
        finish()
    }
}
`
  );

  // WidgetBridgeModule.kt
  writeFile(
    path.join(ktDir, 'WidgetBridgeModule.kt'),
    `package com.rallx.aware

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WidgetBridgeModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName() = "WidgetBridge"

    // avgRating arrives as Double because the React Native bridge passes all JS
    // numbers as Double; we round in JS before calling, so .toInt() is safe.
    @ReactMethod
    fun updateWidgetData(avgRating: Double, date: String) {
        val ctx = reactApplicationContext
        ctx.getSharedPreferences("widget_prefs", Context.MODE_PRIVATE)
            .edit()
            .putInt("widget_avg_rating", avgRating.toInt())
            .putString("widget_date", date)
            .apply()

        val manager = AppWidgetManager.getInstance(ctx)
        val ids = manager.getAppWidgetIds(
            ComponentName(ctx, MoodWidgetProvider::class.java)
        )
        if (ids.isNotEmpty()) {
            ctx.sendBroadcast(
                Intent(ctx, MoodWidgetProvider::class.java).apply {
                    action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                }
            )
        }
    }
}
`
  );

  // WidgetBridgePackage.kt
  writeFile(
    path.join(ktDir, 'WidgetBridgePackage.kt'),
    `package com.rallx.aware

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class WidgetBridgePackage : ReactPackage {
    override fun createNativeModules(ctx: ReactApplicationContext): List<NativeModule> =
        listOf(WidgetBridgeModule(ctx))

    override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
`
  );
}

// ─── AndroidManifest entries ─────────────────────────────────────────────────

function addManifestEntries(manifest: any) {
  const app = manifest.manifest.application?.[0];
  if (!app) throw new Error('No <application> found in AndroidManifest.xml');

  const receivers: any[] = app.receiver ?? [];
  if (!receivers.some((r: any) => r.$?.['android:name'] === '.MoodWidgetProvider')) {
    app.receiver = [
      ...receivers,
      {
        $: { 'android:name': '.MoodWidgetProvider', 'android:exported': 'true' },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': 'android.intent.action.DATE_CHANGED' } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/mood_widget_info',
            },
          },
        ],
      },
    ];
  }

  const activities: any[] = app.activity ?? [];
  if (!activities.some((a: any) => a.$?.['android:name'] === '.MoodWidgetConfigActivity')) {
    app.activity = [
      ...activities,
      {
        $: {
          'android:name': '.MoodWidgetConfigActivity',
          'android:exported': 'true',
          'android:theme': '@android:style/Theme.DeviceDefault',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_CONFIGURE' } },
            ],
          },
        ],
      },
    ];
  }
}

// ─── MainApplication modification ────────────────────────────────────────────

function addBridgePackage(modResults: { contents: string; language: string }) {
  let { contents } = modResults;

  // WidgetBridgePackage is in the same package (com.rallx.aware) — no import needed.
  // Just register it before `return packages`.
  if (!contents.includes('WidgetBridgePackage()')) {
    contents = contents.replace(
      'return packages',
      'packages.add(WidgetBridgePackage())\n    return packages'
    );
  }

  modResults.contents = contents;
}

// ─── Plugin entry point ───────────────────────────────────────────────────────

const withMoodWidget: ConfigPlugin = (config) => {
  // Step A: Run SVG→PNG script
  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      execSync('node scripts/convert-widget-emojis.js', {
        stdio: 'inherit',
        cwd: cfg.modRequest.projectRoot,
      });
      return cfg;
    },
  ]);

  // Step B: Write XML resources
  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      writeXmlResources(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);

  // Step C: Write Kotlin files
  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      writeKotlinFiles(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);

  // Step D: Patch AndroidManifest.xml
  config = withAndroidManifest(config, (cfg) => {
    addManifestEntries(cfg.modResults);
    return cfg;
  });

  // Step E: Patch MainApplication.kt
  config = withMainApplication(config, (cfg) => {
    addBridgePackage(cfg.modResults);
    return cfg;
  });

  return config;
};

export default withMoodWidget;
```

- [ ] **Step 2: Register the plugin in `app.json`**

Open `app.json`. In the `"expo"` → `"plugins"` array, add the entry for the mood widget plugin. The full plugins array after the change:

```json
"plugins": [
  "expo-router",
  [
    "expo-splash-screen",
    {
      "backgroundColor": "#208AEF",
      "android": {
        "image": "./assets/images/splash-icon.png",
        "imageWidth": 76
      }
    }
  ],
  "expo-sharing",
  "expo-updates",
  [
    "expo-notifications",
    {
      "icon": "./assets/images/icon.png",
      "color": "#ffffff",
      "androidMode": "default"
    }
  ],
  "./plugins/with-mood-widget"
]
```

- [ ] **Step 3: Run prebuild to generate the Android project**

```bash
pnpm exec expo prebuild --platform android --clean
```

Expected: No errors. The process logs `✓ widget_emoji_*.png` lines from the SVG script, then exits cleanly.

- [ ] **Step 4: Verify the generated files exist**

```bash
# XML resources
ls android/app/src/main/res/xml/mood_widget_info.xml
ls android/app/src/main/res/layout/mood_widget.xml
ls android/app/src/main/res/drawable/widget_bg_light.xml
ls android/app/src/main/res/drawable/widget_bg_night.xml

# PNGs
ls android/app/src/main/res/drawable/widget_emoji_1_3.png
ls android/app/src/main/res/drawable/widget_emoji_zzz.png

# Kotlin files
ls android/app/src/main/kotlin/com/rallx/aware/MoodWidgetProvider.kt
ls android/app/src/main/kotlin/com/rallx/aware/MoodWidgetConfigActivity.kt
ls android/app/src/main/kotlin/com/rallx/aware/WidgetBridgeModule.kt
ls android/app/src/main/kotlin/com/rallx/aware/WidgetBridgePackage.kt
```

All should exist.

- [ ] **Step 5: Verify AndroidManifest.xml changes**

```bash
grep -A 5 "MoodWidgetProvider" android/app/src/main/AndroidManifest.xml
grep -A 5 "MoodWidgetConfigActivity" android/app/src/main/AndroidManifest.xml
```

Both components should appear in the manifest.

- [ ] **Step 6: Verify MainApplication.kt**

```bash
grep "WidgetBridgePackage" android/app/src/main/kotlin/com/rallx/aware/MainApplication.kt
```

Expected output: `packages.add(WidgetBridgePackage())`

- [ ] **Step 7: Build and run on Android**

```bash
pnpm run android
```

The app should build successfully. Look for any Kotlin compilation errors in the output — if there are none and the app opens on the device, the widget code compiled.

- [ ] **Step 8: Add the widget to the home screen and verify it appears**

On the Android device/emulator:
1. Long-press the home screen → tap "Widgets"
2. Find "rallx-aware" → tap and hold the widget → drag to home screen
3. The style picker (`MoodWidgetConfigActivity`) should appear showing 8 style options
4. Tap a style — the widget should appear on the home screen showing the emoji (either `zzz` / style's `0.svg` since no entries exist yet, or whichever emoji matches today's data)

If the style picker doesn't appear, check the manifest entry for `MoodWidgetConfigActivity` has the correct `APPWIDGET_CONFIGURE` intent filter.

- [ ] **Step 9: Commit**

```bash
git add plugins/with-mood-widget.ts app.json
git commit -m "feat: add mood widget config plugin with native Kotlin widget"
```

---

## Task 3: JS Bridge + EntryContext Integration

**Files:**
- Create: `src/native/WidgetBridge.ts`
- Modify: `src/db/EntryContext.tsx`

**Interfaces:**
- Consumes: `WidgetBridge` NativeModule (registered in Task 2's `WidgetBridgePackage`)
- Consumes: `getAvgRatingByRange(start, end)` from `src/db/statsRepository.ts` — returns `Promise<number | null>`
- Consumes: `localDateISO(date: Date): string` from `src/utils/slotUtils.ts`
- Produces: `updateWidgetData(avgRating: number, date: string): void` — callable from anywhere, no-op on iOS/web

- [ ] **Step 1: Create `src/native/WidgetBridge.ts`**

```bash
mkdir -p src/native
```

Create `src/native/WidgetBridge.ts`:

```typescript
import { NativeModules, Platform } from 'react-native';

const { WidgetBridge } = NativeModules;

export function updateWidgetData(avgRating: number, date: string): void {
  if (Platform.OS !== 'android') return;
  WidgetBridge?.updateWidgetData(avgRating, date);
}
```

- [ ] **Step 2: Update `src/db/EntryContext.tsx`**

The full updated file — compare against the original carefully. The changes are:
1. Three new imports (`localDateISO`, `getAvgRatingByRange`, `updateWidgetData`)
2. A `syncWidget` helper function inside `EntryProvider`
3. All three mutations wrapped to call `syncWidget()` after completion

```typescript
import React, { createContext, useContext } from 'react';
import * as repo from './entryRepository';
import type { EntryWithActivities, NewEntryInput, UpdateEntryInput } from './entryRepository';
import { getAvgRatingByRange } from './statsRepository';
import { localDateISO } from '@/utils/slotUtils';
import { updateWidgetData } from '@/native/WidgetBridge';

interface EntryMutationsValue {
  addEntry: (data: NewEntryInput) => Promise<EntryWithActivities>;
  updateEntry: (id: number, data: UpdateEntryInput) => Promise<void>;
  removeEntry: (id: number) => Promise<void>;
}

const EntryContext = createContext<EntryMutationsValue | null>(null);

export function EntryProvider({ children }: { children: React.ReactNode }) {
  async function syncWidget(): Promise<void> {
    const today = localDateISO(new Date());
    const avg = await getAvgRatingByRange(`${today}T00:00:00`, `${today}T23:59:59`);
    updateWidgetData(avg == null ? 0 : Math.round(avg), today);
  }

  const addEntry: EntryMutationsValue['addEntry'] = async (data) => {
    const result = await repo.insert(data);
    syncWidget().catch(() => {});
    return result;
  };

  const updateEntry: EntryMutationsValue['updateEntry'] = async (id, data) => {
    await repo.update(id, data);
    syncWidget().catch(() => {});
  };

  const removeEntry: EntryMutationsValue['removeEntry'] = async (id) => {
    await repo.remove(id);
    syncWidget().catch(() => {});
  };

  return (
    <EntryContext.Provider value={{ addEntry, updateEntry, removeEntry }}>
      {children}
    </EntryContext.Provider>
  );
}

export function useEntryMutations(): EntryMutationsValue {
  const ctx = useContext(EntryContext);
  if (!ctx) throw new Error('useEntryMutations must be used within EntryProvider');
  return ctx;
}
```

- [ ] **Step 3: Build and test that the widget updates after an entry**

```bash
pnpm run android
```

1. Add the widget to the home screen (if not already there)
2. Open the app and add a new entry with a rating of 4
3. Press the home button to go to the home screen
4. The widget should now show the emoji for rating 4 from the selected style

If the widget doesn't update immediately, try rotating the screen or waiting up to 30 seconds (the `onUpdate` fires when the broadcast is received).

- [ ] **Step 4: Commit**

```bash
git add src/native/WidgetBridge.ts src/db/EntryContext.tsx
git commit -m "feat: add widget bridge and sync widget after entry mutations"
```

---

## Task 4: HomeScreen Deep-Link Handling

**Files:**
- Modify: `src/features/home/HomeScreen.tsx`

**Interfaces:**
- Consumes: `useLocalSearchParams<{ entryTime?: string }>()` from `expo-router` — reads the `entryTime` query param delivered by the widget tap deep link `rallxaware:///?entryTime=YYYY-MM-DDTHH:00:00`
- Consumes: `getByEntryTime(entryTime: string): Promise<EntryWithActivities | undefined>` from `@/db/entryRepository`
- Consumes: `slotLabel(entryTime: string): string` from `@/utils/slotUtils` — already imported in HomeScreen
- Consumes: `SheetState`, `setSheet` — already present in HomeScreen
- Produces: When the app is launched via the widget tap deep link, the HomeScreen auto-opens `NewEntrySheet` for the specified time slot

- [ ] **Step 1: Add the deep-link handler to `src/features/home/HomeScreen.tsx`**

Add three things to the existing `HomeScreen.tsx`:

**A. Add `useLocalSearchParams` to the expo-router import** (line 16 — the `useFocusEffect` import):

```typescript
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
```

**B. Add `getByEntryTime` to the entryRepository import** — find the existing import from `@/db/entryRepository` (line 12-13) and add `getByEntryTime`:

```typescript
import type { EntryWithActivities } from '@/db/entryRepository';
import { getByEntryTime } from '@/db/entryRepository';
```

**C. Add the deep-link `useEffect` inside `HomeScreen`**, immediately after the `const [sheet, setSheet] = useState<SheetState>(CLOSED_SHEET);` line (around line 76):

```typescript
// Deep link from widget tap: rallxaware:///?entryTime=YYYY-MM-DDTHH:00:00
const { entryTime: widgetEntryTime } = useLocalSearchParams<{ entryTime?: string }>();
const handledWidgetParam = useRef<string | undefined>(undefined);

useEffect(() => {
  if (!widgetEntryTime || widgetEntryTime === handledWidgetParam.current) return;
  handledWidgetParam.current = widgetEntryTime;
  getByEntryTime(widgetEntryTime).then((existing) => {
    setSheet({
      open: true,
      entryTime: widgetEntryTime,
      label: slotLabel(widgetEntryTime),
      existingEntry: existing,
    });
  });
}, [widgetEntryTime]);
```

- [ ] **Step 2: Build and test the deep link**

```bash
pnpm run android
```

With the app running in the background (or closed), tap the widget on the home screen.

Expected behaviour:
- The app opens to the Home tab
- The NewEntrySheet slides up pre-filled with the current hour's slot label (e.g., "2 PM")
- If an entry already exists for that slot, its data is pre-loaded for editing

To test manually without a physical device widget tap, use `adb`:
```bash
adb shell am start -W -a android.intent.action.VIEW -d "rallxaware:///?entryTime=$(date +%Y-%m-%dT%H):00:00" com.rallx.aware
```

The sheet should open for the current hour.

- [ ] **Step 3: Commit**

```bash
git add src/features/home/HomeScreen.tsx
git commit -m "feat: handle widget tap deep link to open NewEntrySheet"
```

---

## Verification Checklist

Run through these manually before declaring the feature complete:

- [ ] `expo prebuild --platform android --clean` completes without errors
- [ ] All PNG drawables exist in `android/app/src/main/res/drawable/`
- [ ] Widget appears in the Android widget picker under the app name
- [ ] Style picker shows 8 previews on first add
- [ ] Selecting a style updates the widget immediately
- [ ] Adding an entry updates the widget emoji to the correct rating emoji
- [ ] Deleting all entries reverts widget to the empty-state emoji (`0.svg` or `zzz.svg`)
- [ ] Tapping the widget opens the app and shows the NewEntrySheet for the current hour
- [ ] Re-tapping the widget (same hour) shows the existing entry pre-loaded for editing
- [ ] At midnight the widget shows the empty-state emoji (verify by mocking date or waiting)
- [ ] Widget renders correctly in both system light and dark themes
