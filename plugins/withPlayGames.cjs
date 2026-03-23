/* plugins/withPlayGames.cjs
 *
 * Expo Config Plugin (CommonJS) for Google Play Games Services (PGS) Achievements.
 * - Adds play_games_app_id string
 * - Adds APP_ID metadata to AndroidManifest
 * - Adds play-services-games-v2 dependency
 * - Writes native Kotlin module files under <package>.playgames
 * - Patches MainApplication to register PlayGamesPackage + init PlayGamesSdk
 *
 * NOTE:
 * - This plugin expects you have generated android/ directory (prebuild/EAS dev build).
 * - Make sure expo.android.package is set in app.json/app.config.
 */

const fs = require("node:fs");
const path = require("node:path");

const {
  AndroidConfig,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withStringsXml,
} = require("expo/config-plugins");

const DEFAULT_GAMES_DEP = "com.google.android.gms:play-services-games-v2:20.1.2";

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function withPlayGamesStrings(config, props) {
  return withStringsXml(config, (modConfig) => {
    modConfig.modResults = AndroidConfig.Strings.setStringItem(
      [
        {
          $: {
            name: "play_games_app_id",
            translatable: "false",
          },
          _: String(props.gamesAppId),
        },
      ],
      modConfig.modResults
    );
    return modConfig;
  });
}

function withPlayGamesManifest(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);

    app["meta-data"] = app["meta-data"] ?? [];
    const exists = app["meta-data"].some(
      (entry) => entry?.$?.["android:name"] === "com.google.android.gms.games.APP_ID"
    );

    if (!exists) {
      app["meta-data"].push({
        $: {
          "android:name": "com.google.android.gms.games.APP_ID",
          "android:value": "@string/play_games_app_id",
        },
      });
    }

    return modConfig;
  });
}

function withPlayGamesDependency(config, props) {
  return withAppBuildGradle(config, (modConfig) => {
    const dep = props.gamesDependency ?? DEFAULT_GAMES_DEP;
    if (modConfig.modResults.contents.includes(dep)) return modConfig;

    modConfig.modResults.contents = modConfig.modResults.contents.replace(
      /dependencies\s*\{/,
      `dependencies {\n    implementation("${dep}")`
    );

    return modConfig;
  });
}

function writeNativeFiles(root, packageName) {
  const packageDir = path.join(
    root,
    "android",
    "app",
    "src",
    "main",
    "java",
    ...packageName.split("."),
    "playgames"
  );
  ensureDir(packageDir);

  const modulePath = path.join(packageDir, "PlayGamesModule.kt");
  const packagePath = path.join(packageDir, "PlayGamesPackage.kt");

  const moduleSrc = `package ${packageName}.playgames

import android.app.Activity
import android.content.Intent
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.gms.games.PlayGames

class PlayGamesModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext), ActivityEventListener {
  private val rcAchievementsUi = 7342

  init {
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "PlayGamesModule"

  @ReactMethod
  fun signIn(promise: Promise) {
    val activity = currentActivity ?: run {
      promise.resolve(mapOf("authenticated" to false))
      return
    }

    val signInClient = PlayGames.getGamesSignInClient(activity)
    signInClient.isAuthenticated()
      .addOnSuccessListener { auth ->
        if (auth.isAuthenticated) {
          promise.resolve(mapOf("authenticated" to true))
        } else {
          signInClient.signIn()
            .addOnSuccessListener { nextAuth ->
              promise.resolve(mapOf("authenticated" to nextAuth.isAuthenticated))
            }
            .addOnFailureListener {
              promise.resolve(mapOf("authenticated" to false))
            }
        }
      }
      .addOnFailureListener {
        promise.resolve(mapOf("authenticated" to false))
      }
  }

  @ReactMethod
  fun unlock(achievementId: String, promise: Promise) {
    val activity = currentActivity ?: run {
      promise.resolve(null)
      return
    }
    PlayGames.getAchievementsClient(activity)
      .unlockImmediate(achievementId)
      .addOnSuccessListener { promise.resolve(null) }
      .addOnFailureListener { promise.resolve(null) }
  }

  @ReactMethod
  fun increment(achievementId: String, steps: Int, promise: Promise) {
    val activity = currentActivity ?: run {
      promise.resolve(null)
      return
    }
    val safeSteps = if (steps <= 0) 0 else steps
    PlayGames.getAchievementsClient(activity)
      .incrementImmediate(achievementId, safeSteps)
      .addOnSuccessListener { promise.resolve(null) }
      .addOnFailureListener { promise.resolve(null) }
  }

  @ReactMethod
  fun showAchievementsUI(promise: Promise) {
    val activity = currentActivity ?: run {
      promise.resolve(null)
      return
    }
    PlayGames.getAchievementsClient(activity)
      .achievementsIntent
      .addOnSuccessListener { intent ->
        activity.startActivityForResult(intent, rcAchievementsUi)
        promise.resolve(null)
      }
      .addOnFailureListener {
        promise.resolve(null)
      }
  }

  override fun onActivityResult(activity: Activity?, requestCode: Int, resultCode: Int, data: Intent?) {
    // no-op
  }

  override fun onNewIntent(intent: Intent?) {
    // no-op
  }
}
`;

  const packageSrc = `package ${packageName}.playgames

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class PlayGamesPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(PlayGamesModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;

  fs.writeFileSync(modulePath, moduleSrc);
  fs.writeFileSync(packagePath, packageSrc);
}

function patchMainApplication(mainAppPath, packageName) {
  let src = fs.readFileSync(mainAppPath, "utf8");

  const importPackage = `import ${packageName}.playgames.PlayGamesPackage`;
  const importSdk = "import com.google.android.gms.games.PlayGamesSdk";

  // RN New Architecture templates may not include SoLoader import; we still try a safe insertion point.
  if (!src.includes(importPackage)) {
    if (src.match(/import .*SoLoader.*\n/)) {
      src = src.replace(/import .*SoLoader.*\n/, (m) => `${m}${importPackage}\n`);
    } else {
      src = src.replace(/^package .*?\n/, (m) => `${m}\n${importPackage}\n`);
    }
  }

  if (!src.includes(importSdk)) {
    if (src.match(/import .*SoLoader.*\n/)) {
      src = src.replace(/import .*SoLoader.*\n/, (m) => `${m}${importSdk}\n`);
    } else {
      src = src.replace(/^package .*?\n/, (m) => `${m}\n${importSdk}\n`);
    }
  }

  // Register ReactPackage
  if (src.includes("PackageList(this).packages.apply {") && !src.includes("add(PlayGamesPackage())")) {
    src = src.replace(
      "PackageList(this).packages.apply {",
      "PackageList(this).packages.apply {\n            add(PlayGamesPackage())"
    );
  }

  // Initialize SDK
  if (src.includes("super.onCreate()") && !src.includes("PlayGamesSdk.initialize(this)")) {
    src = src.replace("super.onCreate()", "super.onCreate()\n    PlayGamesSdk.initialize(this)");
  }

  fs.writeFileSync(mainAppPath, src);
}

function withNativePlayGamesModule(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const root = modConfig.modRequest.projectRoot;
      const packageName = modConfig.android?.package;

      if (!packageName) {
        throw new Error("withPlayGames: expo.android.package is required.");
      }

      const mainAppKt = path.join(
        root,
        "android",
        "app",
        "src",
        "main",
        "java",
        ...packageName.split("."),
        "MainApplication.kt"
      );
      const mainAppJava = path.join(
        root,
        "android",
        "app",
        "src",
        "main",
        "java",
        ...packageName.split("."),
        "MainApplication.java"
      );

      const mainAppPath = fs.existsSync(mainAppKt) ? mainAppKt : mainAppJava;

      if (!fs.existsSync(mainAppPath)) {
        throw new Error(`withPlayGames: MainApplication not found at ${mainAppKt} or ${mainAppJava}`);
      }

      writeNativeFiles(root, packageName);
      patchMainApplication(mainAppPath, packageName);

      const proguardPath = path.join(root, "android", "app", "proguard-rules.pro");
      const keepRule = "\n# Play Games SDK keep rules\n-keep class com.google.android.gms.games.** { *; }\n";
      const existing = fs.existsSync(proguardPath) ? fs.readFileSync(proguardPath, "utf8") : "";

      if (!existing.includes("com.google.android.gms.games")) {
        fs.writeFileSync(proguardPath, `${existing}${keepRule}`);
      }

      return modConfig;
    },
  ]);
}

function withPlayGames(config, props) {
  if (!props || !props.gamesAppId) throw new Error("withPlayGames: gamesAppId is required.");

  let next = config;
  next = withPlayGamesStrings(next, props);
  next = withPlayGamesManifest(next);
  next = withPlayGamesDependency(next, props);
  next = withNativePlayGamesModule(next);
  return next;
}

module.exports = withPlayGames;