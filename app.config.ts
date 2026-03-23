import type { ConfigContext, ExpoConfig } from "expo/config";

const appJson = require("./app.json");

function resolveAndroidAppId(): string | null {
  return "ca-app-pub-6742698329380447~9262221113";
}

function resolveAppLocale(): "ko" | "en" {
  const raw = (process.env.APP_VARIANT ?? process.env.EXPO_PUBLIC_APP_LOCALE ?? "ko").toLowerCase();
  return raw === "en" ? "en" : "ko";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = (appJson.expo ?? config) as ExpoConfig;
  const appLocale = resolveAppLocale();
  const isEnglish = appLocale === "en";
  const plugins = [...(base.plugins ?? [])].filter((plugin) => {
    if (typeof plugin === "string") return plugin !== "react-native-google-mobile-ads";
    if (Array.isArray(plugin)) return plugin[0] !== "react-native-google-mobile-ads";
    return true;
  });

  const androidAppId = resolveAndroidAppId();

  if (androidAppId) {
    plugins.push([
      "react-native-google-mobile-ads",
      {
        androidAppId,
      },
    ]);
  }

  return {
    ...base,
    name: isEnglish ? "Jamo Puzzle EN" : (base.name ?? "jamo-puzzle"),
    slug: isEnglish ? "jamo-puzzle-en" : (base.slug ?? "jamo-puzzle"),
    scheme: isEnglish ? "jamopuzzleen" : (base.scheme ?? "jamopuzzle"),
    android: {
      ...base.android,
      package: isEnglish ? "com.lllmmm111222.jamopuzzle.en" : (base.android?.package ?? "com.lllmmm111222.jamopuzzle"),
    },
    extra: {
      ...(base.extra ?? {}),
      appLocale,
    },
    plugins,
  };
};
