import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { usePreferences } from '@/components/providers/preferences-provider';
import { usePuzzleTheme } from '@/lib/theme/puzzleTheme';
import type { KeyState } from '@/types/puzzle';
import { toCompatJamo } from '@/utils/jamoDisplay';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

type SlotType = 'cho' | 'jung' | 'jong' | null;

export interface JamoKeyboardProps {
  keyStates: Record<string, KeyState>;
  disabled?: boolean;
  submitDisabled?: boolean;
  currentSlotType?: SlotType;
  highContrast?: boolean;
  onKeyPress: (key: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
}

const ROW_1 = ['\u3142', '\u3148', '\u3137', '\u3131', '\u3145', '\u315B', '\u3155', '\u3151'];
const ROW_2 = ['\u3141', '\u3134', '\u3147', '\u3139', '\u314E', '\u3157', '\u3153', '\u314F', '\u3163'];
const ROW_3_KEYS = ['\u314B', '\u314C', '\u314A', '\u314D', '\u3160', '\u315C', '\u3161'];

const KEY_PRIORITY: Record<KeyState, number> = {
  unused: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

type KeyboardPalette = {
  keyBg: Record<KeyState, string>;
  keyBorder: Record<KeyState, string>;
  keyText: Record<KeyState, string>;
  actionBg: string;
  actionText: string;
};

function getKeyboardPalette(theme: ReturnType<typeof usePuzzleTheme>, highContrast?: boolean): KeyboardPalette {
  const subtleBg = theme.scheme === 'dark' ? '#1f2937' : '#e2e8f0';
  const subtleBorder = theme.scheme === 'dark' ? '#475569' : '#cbd5e1';

  if (!highContrast) {
    return {
      keyBg: {
        unused: subtleBg,
        absent: subtleBg,
        present: theme.scheme === 'dark' ? '#92400e' : '#d97706',
        correct: theme.scheme === 'dark' ? '#166534' : '#16a34a',
      },
      keyBorder: {
        unused: subtleBorder,
        absent: theme.scheme === 'dark' ? '#64748b' : '#94a3b8',
        present: theme.scheme === 'dark' ? '#b45309' : '#b45309',
        correct: theme.scheme === 'dark' ? '#15803d' : '#15803d',
      },
      keyText: {
        unused: theme.text,
        absent: theme.scheme === 'dark' ? '#94a3b8' : '#64748b',
        present: '#ffffff',
        correct: '#ffffff',
      },
      actionBg: theme.key.actionBg,
      actionText: theme.key.actionText,
    };
  }

  return {
    keyBg: {
      unused: subtleBg,
      absent: subtleBg,
      present: theme.scheme === 'dark' ? '#b45309' : '#d97706',
      correct: theme.scheme === 'dark' ? '#15803d' : '#16a34a',
    },
    keyBorder: {
      unused: subtleBorder,
      absent: theme.scheme === 'dark' ? '#64748b' : '#94a3b8',
      present: theme.scheme === 'dark' ? '#f59e0b' : '#b45309',
      correct: theme.scheme === 'dark' ? '#22c55e' : '#15803d',
    },
    keyText: {
      unused: theme.scheme === 'dark' ? '#e2e8f0' : '#0f172a',
      absent: theme.scheme === 'dark' ? '#94a3b8' : '#475569',
      present: '#ffffff',
      correct: '#ffffff',
    },
    actionBg: theme.key.actionBg,
    actionText: theme.key.actionText,
  };
}

function resolveKeyState(rawState: KeyState | undefined): KeyState {
  if (!rawState) return 'unused';
  return KEY_PRIORITY[rawState] >= KEY_PRIORITY.unused ? rawState : 'unused';
}

export function JamoKeyboard({
  keyStates,
  disabled,
  submitDisabled,
  currentSlotType = null,
  highContrast,
  onKeyPress,
  onBackspace,
  onSubmit,
}: JamoKeyboardProps) {
  const theme = usePuzzleTheme();
  const colors = useAppColors();
  const { prefs } = usePreferences();
  const palette = getKeyboardPalette(theme, highContrast);

  const triggerHaptic = () => {
    if (!prefs.hapticsEnabled) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const renderKey = (key: string) => {
    const keyState = resolveKeyState(keyStates[key]);
    return (
      <Pressable
        key={key}
        disabled={disabled}
        onPress={() => {
          triggerHaptic();
          onKeyPress(key);
        }}
        style={({ pressed }) => [
          styles.key,
          {
            backgroundColor: palette.keyBg[keyState],
            borderColor: palette.keyBorder[keyState],
          },
          pressed && !disabled && styles.pressed,
        ]}>
        <AppText style={[styles.keyText, { color: palette.keyText[keyState] }]}>{toCompatJamo(key)}</AppText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.row}>{ROW_1.map(renderKey)}</View>
      <View style={styles.row}>{ROW_2.map(renderKey)}</View>

      <View style={styles.row}>
        <Pressable
          disabled={disabled || submitDisabled}
          onPress={() => {
            triggerHaptic();
            onSubmit();
          }}
          style={[styles.actionKey, { backgroundColor: palette.actionBg }, submitDisabled && styles.actionKeyDisabled]}>
          <AppText style={[styles.actionText, { color: palette.actionText }]}>{STR.keyboard.enter}</AppText>
        </Pressable>

        {ROW_3_KEYS.map(renderKey)}

        <Pressable
          disabled={disabled}
          onPress={() => {
            triggerHaptic();
            onBackspace();
          }}
          style={[styles.actionKey, { backgroundColor: palette.actionBg }]}>
          <AppText style={[styles.actionText, { color: palette.actionText }]}>{STR.keyboard.delete}</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    width: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    flexWrap: 'nowrap',
    width: '100%',
  },
  key: {
    flex: 1,
    minWidth: 0,
    maxWidth: 38,
    height: 44,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
  },
  keyText: {
    fontWeight: '700',
  },
  actionKey: {
    minWidth: 56,
    height: 44,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  actionKeyDisabled: {
    opacity: 0.5,
  },
  actionText: {
    fontWeight: '700',
    fontSize: 13,
  },
  pressed: {
    opacity: 0.85,
  },
});
