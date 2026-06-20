import type { ConfigPlugin } from '@expo/config-plugins';
import {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} from '@expo/config-plugins';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

function writeFile(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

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

function writeKotlinFiles(platformRoot: string) {
  const ktDir = path.join(
    platformRoot,
    'app', 'src', 'main', 'kotlin', 'com', 'rallx', 'aware'
  );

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

            val nightFlags =
                context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
            val bgName = if (nightFlags == Configuration.UI_MODE_NIGHT_YES)
                "widget_bg_night" else "widget_bg_light"
            val bgRes = context.resources.getIdentifier(bgName, "drawable", context.packageName)
            if (bgRes != 0) {
                views.setInt(R.id.widget_container, "setBackgroundResource", bgRes)
            }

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

function addBridgePackage(modResults: { contents: string; language: string }) {
  let { contents } = modResults;
  // WidgetBridgePackage is in the same package (com.rallx.aware) — no import needed.
  if (!contents.includes('WidgetBridgePackage()')) {
    // New-arch template: PackageList(this).packages.apply { ... }
    if (contents.includes('PackageList(this).packages.apply {')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(WidgetBridgePackage())'
      );
    } else {
      // Old-arch fallback: getPackages() / return packages
      contents = contents.replace(
        'return packages',
        'packages.add(WidgetBridgePackage())\n    return packages'
      );
    }
  }
  modResults.contents = contents;
}

const withMoodWidget: ConfigPlugin = (config) => {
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

  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      writeXmlResources(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);

  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      writeKotlinFiles(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);

  config = withAndroidManifest(config, (cfg) => {
    addManifestEntries(cfg.modResults);
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    addBridgePackage(cfg.modResults);
    return cfg;
  });

  return config;
};

export default withMoodWidget;
