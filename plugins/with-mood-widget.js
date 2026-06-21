"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const config_plugins_1 = require("@expo/config-plugins");
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
function writeFile(filePath, content) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
}
function writeXmlResources(platformRoot) {
    const xmlDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'xml');
    const layoutDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'layout');
    const drawableDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'drawable');
    writeFile(path.join(xmlDir, 'mood_widget_info.xml'), `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:minWidth="40dp"
  android:minHeight="40dp"
  android:minResizeWidth="40dp"
  android:minResizeHeight="40dp"
  android:maxResizeWidth="584dp"
  android:maxResizeHeight="584dp"
  android:targetCellWidth="1"
  android:targetCellHeight="1"
  android:updatePeriodMillis="1800000"
  android:initialLayout="@layout/mood_widget"
  android:configure="com.rallx.aware.MoodWidgetConfigActivity"
  android:previewImage="@drawable/widget_emoji_1_4"
  android:resizeMode="horizontal|vertical"
  android:widgetCategory="home_screen" />
`);
    writeFile(path.join(layoutDir, 'mood_widget.xml'), `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/widget_container"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@android:color/transparent"
  android:padding="4dp">

  <ImageView
    android:id="@+id/widget_emoji_image"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:layout_gravity="center"
    android:scaleType="fitCenter" />

</FrameLayout>
`);
    writeFile(path.join(drawableDir, 'widget_bg_light.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
  android:shape="rectangle">
  <corners android:radius="16dp" />
  <solid android:color="#F0F4F8" />
</shape>
`);
    writeFile(path.join(drawableDir, 'widget_bg_night.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
  android:shape="rectangle">
  <corners android:radius="16dp" />
  <solid android:color="#1A1A2E" />
</shape>
`);
}
function writeKotlinFiles(platformRoot) {
    const ktDir = path.join(platformRoot, 'app', 'src', 'main', 'kotlin', 'com', 'rallx', 'aware');
    writeFile(path.join(ktDir, 'MoodWidgetProvider.kt'), `package com.rallx.aware

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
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

            val tapIntent = Intent(context, WidgetTapReceiver::class.java)
            val pending = android.app.PendingIntent.getBroadcast(
                context, widgetId, tapIntent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or
                    android.app.PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_container, pending)

            appWidgetManager.updateAppWidget(widgetId, views)
        }
    }
}
`);
    writeFile(path.join(ktDir, 'MoodWidgetConfigActivity.kt'), `package com.rallx.aware

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.Gravity
import android.widget.*
import android.widget.GridLayout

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

        val grid = GridLayout(this).apply {
            columnCount = 4
        }

        for (style in 1..8) {
            val previewRes = resources.getIdentifier(
                "widget_emoji_\${style}_4", "drawable", packageName
            )
            if (previewRes == 0) continue
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(12, 12, 12, 12)
            }

            val img = ImageView(this).apply {
                setImageResource(previewRes)
                scaleType = ImageView.ScaleType.FIT_CENTER
            }
            card.addView(img, LinearLayout.LayoutParams(100, 100))

            card.addView(TextView(this).apply {
                text = "Style \$style"
                gravity = Gravity.CENTER
                textSize = 11f
                setPadding(0, 6, 0, 0)
            })

            card.setOnClickListener { onStyleSelected(style) }

            val params = GridLayout.LayoutParams().apply {
                width = 0
                height = GridLayout.LayoutParams.WRAP_CONTENT
                columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                setMargins(8, 8, 8, 8)
            }
            grid.addView(card, params)
        }

        root.addView(grid, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ))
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
`);
    writeFile(path.join(ktDir, 'WidgetBridgeModule.kt'), `package com.rallx.aware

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
`);
    writeFile(path.join(ktDir, 'WidgetBridgePackage.kt'), `package com.rallx.aware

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
`);
    writeFile(path.join(ktDir, 'WidgetTapReceiver.kt'), `package com.rallx.aware

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri

class WidgetTapReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val now = java.time.LocalDateTime.now()
        val slotTime = "\${now.toLocalDate()}T\${String.format("%02d", now.hour)}:00:00"
        context.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse("rallxaware:///?entryTime=\$slotTime"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }
}
`);
}
function addManifestEntries(manifest) {
    var _a, _b, _c, _d, _e;
    const app = (_a = manifest.manifest.application) === null || _a === void 0 ? void 0 : _a[0];
    if (!app)
        throw new Error('No <application> found in AndroidManifest.xml');
    const receivers = (_b = app.receiver) !== null && _b !== void 0 ? _b : [];
    if (!receivers.some((r) => { var _a; return ((_a = r.$) === null || _a === void 0 ? void 0 : _a['android:name']) === '.MoodWidgetProvider'; })) {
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
    if (!((_c = app.receiver) !== null && _c !== void 0 ? _c : []).some((r) => { var _a; return ((_a = r.$) === null || _a === void 0 ? void 0 : _a['android:name']) === '.WidgetTapReceiver'; })) {
        app.receiver = [
            ...((_d = app.receiver) !== null && _d !== void 0 ? _d : []),
            { $: { 'android:name': '.WidgetTapReceiver', 'android:exported': 'false' } },
        ];
    }
    const activities = (_e = app.activity) !== null && _e !== void 0 ? _e : [];
    if (!activities.some((a) => { var _a; return ((_a = a.$) === null || _a === void 0 ? void 0 : _a['android:name']) === '.MoodWidgetConfigActivity'; })) {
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
function addBridgePackage(modResults) {
    let { contents } = modResults;
    // WidgetBridgePackage is in the same package (com.rallx.aware) — no import needed.
    if (!contents.includes('WidgetBridgePackage()')) {
        // New-arch template: PackageList(this).packages.apply { ... }
        if (contents.includes('PackageList(this).packages.apply {')) {
            contents = contents.replace('PackageList(this).packages.apply {', 'PackageList(this).packages.apply {\n          add(WidgetBridgePackage())');
        }
        else if (contents.includes('return packages')) {
            // Old-arch: replace ALL return paths (try/catch blocks can have multiple)
            contents = contents.replace(/return packages/g, 'packages.add(WidgetBridgePackage())\n    return packages');
        }
        else {
            throw new Error('with-mood-widget: cannot inject WidgetBridgePackage into MainApplication.kt — ' +
                'neither "PackageList(this).packages.apply {" nor "return packages" was found. ' +
                'Register WidgetBridgePackage() manually in getPackages().');
        }
    }
    modResults.contents = contents;
}
const withMoodWidget = (config) => {
    config = (0, config_plugins_1.withDangerousMod)(config, [
        'android',
        (cfg) => {
            // Run SVG→PNG conversion first; XML and Kotlin files reference those drawables
            (0, child_process_1.execSync)(`"${process.execPath}" scripts/convert-widget-emojis.mjs`, {
                stdio: 'inherit',
                cwd: cfg.modRequest.projectRoot,
            });
            writeXmlResources(cfg.modRequest.platformProjectRoot);
            writeKotlinFiles(cfg.modRequest.platformProjectRoot);
            return cfg;
        },
    ]);
    config = (0, config_plugins_1.withAndroidManifest)(config, (cfg) => {
        addManifestEntries(cfg.modResults);
        return cfg;
    });
    config = (0, config_plugins_1.withMainApplication)(config, (cfg) => {
        addBridgePackage(cfg.modResults);
        return cfg;
    });
    return config;
};
exports.default = withMoodWidget;
