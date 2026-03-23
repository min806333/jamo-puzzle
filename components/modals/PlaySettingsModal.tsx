import { Modal, Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface PlaySettingsModalProps {
  visible: boolean;
  darkMode: boolean;
  hapticsEnabled: boolean;
  highContrast: boolean;
  stealthMode: boolean;
  onClose: () => void;
  onToggleDarkMode: (next: boolean) => void;
  onToggleHaptics: (next: boolean) => void;
  onToggleHighContrast: (next: boolean) => void;
  onToggleStealthMode: (next: boolean) => void;
}

function Row({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.row}>
      <AppText style={[styles.rowLabel, { color: colors.text }]}>{label}</AppText>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

export function PlaySettingsModal({
  visible,
  darkMode,
  hapticsEnabled,
  highContrast,
  stealthMode,
  onClose,
  onToggleDarkMode,
  onToggleHaptics,
  onToggleHighContrast,
  onToggleStealthMode,
}: PlaySettingsModalProps) {
  const colors = useAppColors();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <AppText style={[styles.title, { color: colors.text }]}>{STR.settings.title}</AppText>
            <Pressable onPress={onClose} style={[styles.backBtn, { backgroundColor: colors.bg }]} accessibilityLabel={STR.settingsModal.close}>
              <AppText style={[styles.backText, { color: colors.text }]}>{STR.settingsModal.close}</AppText>
            </Pressable>
          </View>

          <Row label={STR.settings.darkMode} value={darkMode} onChange={onToggleDarkMode} />
          <Row label={STR.settings.haptics} value={hapticsEnabled} onChange={onToggleHaptics} />
          <Row label={STR.settingsModal.highContrast} value={highContrast} onChange={onToggleHighContrast} />
          <Row label={STR.settingsModal.stealthMode} value={stealthMode} onChange={onToggleStealthMode} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  backBtn: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backText: {
    fontWeight: '800',
    fontSize: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    fontWeight: '600',
  },
});
