import type { TextProps } from "react-native";
import { Platform, StyleSheet, Text } from "react-native";
import { useTheme } from "@react-navigation/native";
import type React from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { decodeUnicodeEscape } from "@/utils/text";

export type AppTextProps = TextProps;

function getSafeLineHeight(fontSize: number): number {
  if (fontSize <= 14) return 20;
  if (fontSize <= 16) return 23;
  if (fontSize <= 18) return 26;
  return Math.round(fontSize * 1.4);
}

function normalizeChildren(node: React.ReactNode): React.ReactNode {
  if (typeof node === "string") {
    return decodeUnicodeEscape(node).normalize("NFC");
  }
  if (Array.isArray(node)) return node.map(normalizeChildren);
  return node;
}

export function AppText({ style, children, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const { prefs } = usePreferences();
  const flattened = StyleSheet.flatten(style) ?? {};
  const resolvedFontSize =
    typeof flattened.fontSize === "number" ? flattened.fontSize : prefs.largeText ? 18 : 16;
  const resolvedLineHeight =
    typeof flattened.lineHeight === "number" ? flattened.lineHeight : getSafeLineHeight(resolvedFontSize);

  return (
    <Text
      {...rest}
      style={[
        styles.default,
        {
          color: colors.text,
          fontSize: resolvedFontSize,
          lineHeight: resolvedLineHeight,
          fontFamily: "NotoSansKR",
        },
        style,
      ]}
    >
      {normalizeChildren(children)}
    </Text>
  );
}

const styles = StyleSheet.create({
  default: {
    fontFamily: "NotoSansKR",
    ...(Platform.OS === "android"
      ? {
          includeFontPadding: true,
        }
      : null),
  },
});
