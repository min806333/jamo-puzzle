import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';

import { AppText } from '@/components/AppText';
import type { KordlePrefs } from '@/types/prefs';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface SettingsModalProps {
  visible: boolean;
  prefs: KordlePrefs;
  importText: string;
  onImportTextChange: (value: string) => void;
  onToggle: (key: keyof KordlePrefs, value: boolean) => void;
  onCopyRecord: () => string;
  onImportRecord: () => Promise<boolean>;
  onClose: () => void;
}

function ToggleRow({
  label,
  value,
  onChange,
  textColor,
  borderColor,
  bgColor,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  textColor: string;
  borderColor: string;
  bgColor: string;
}) {
  return (
    <View style={styles.toggleRow}>
      <AppText style={[styles.toggleLabel, { color: textColor }]}>{label}</AppText>
      <Pressable
        style={[styles.togglePill, { borderColor }, value && { backgroundColor: textColor, borderColor: textColor }]}
        onPress={() => onChange(!value)}>
        <AppText style={[styles.toggleText, { color: value ? bgColor : textColor }]}>{value ? 'ON' : 'OFF'}</AppText>
      </Pressable>
    </View>
  );
}

export function SettingsModal({
  visible,
  prefs,
  importText,
  onImportTextChange,
  onToggle,
  onCopyRecord,
  onImportRecord,
  onClose,
}: SettingsModalProps) {
  const colors = useAppColors();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <AppText style={[styles.title, { color: colors.text }]}>{STR.settingsModal.title}</AppText>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.bg }]}>
              <AppText style={[styles.closeText, { color: colors.text }]}>{STR.settingsModal.close}</AppText>
            </Pressable>
          </View>

          <ToggleRow
            label={STR.settingsModal.hardMode}
            value={prefs.hardMode}
            onChange={(v) => onToggle('hardMode', v)}
            textColor={colors.text}
            borderColor={colors.border}
            bgColor={colors.bg}
          />
          <ToggleRow
            label={STR.settingsModal.highContrast}
            value={prefs.highContrast}
            onChange={(v) => onToggle('highContrast', v)}
            textColor={colors.text}
            borderColor={colors.border}
            bgColor={colors.bg}
          />
          <ToggleRow
            label={STR.settingsModal.includeLink}
            value={prefs.includeLink}
            onChange={(v) => onToggle('includeLink', v)}
            textColor={colors.text}
            borderColor={colors.border}
            bgColor={colors.bg}
          />
          <ToggleRow
            label={STR.settingsModal.includeStreak}
            value={prefs.includeStreak}
            onChange={(v) => onToggle('includeStreak', v)}
            textColor={colors.text}
            borderColor={colors.border}
            bgColor={colors.bg}
          />
          <ToggleRow
            label={STR.settingsModal.stealthMode}
            value={prefs.stealthMode}
            onChange={(v) => onToggle('stealthMode', v)}
            textColor={colors.text}
            borderColor={colors.border}
            bgColor={colors.bg}
          />

          <View style={styles.actionRow}>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: colors.text }]}
              onPress={async () => {
                const text = onCopyRecord();
                await Clipboard.setStringAsync(text);
              }}>
              <AppText style={[styles.actionBtnText, { color: colors.bg }]}>{STR.settingsModal.copyRecord}</AppText>
            </Pressable>
          </View>

          <TextInput
            style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg }]}
            multiline
            placeholder={STR.settingsModal.importPlaceholder}
            placeholderTextColor={colors.muted}
            value={importText}
            onChangeText={onImportTextChange}
          />

          <Pressable style={[styles.actionBtn, { backgroundColor: colors.text }]} onPress={() => void onImportRecord()}>
            <AppText style={[styles.actionBtnText, { color: colors.bg }]}>{STR.settingsModal.importRecord}</AppText>
          </Pressable>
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
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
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
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    fontWeight: '600',
  },
  togglePill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toggleText: {
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  actionBtn: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignSelf: 'flex-start',
  },
  actionBtnText: {
    fontWeight: '700',
  },
  input: {
    minHeight: 84,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    textAlignVertical: 'top',
    fontFamily: 'NotoSansKR',
  },
});
