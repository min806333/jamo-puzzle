import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface HelpModalProps {
  visible: boolean;
  onClose: () => void;
}

function ExampleRow({ label, color, exampleTile }: { label: string; color: string; exampleTile: string }) {
  return (
    <View style={styles.exampleRow}>
      <View style={[styles.tile, { backgroundColor: color }]}>
        <AppText style={styles.tileText}>{exampleTile}</AppText>
      </View>
      <AppText style={styles.exampleLabel}>{label}</AppText>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText style={styles.sectionTitle}>{title}</AppText>
      {children}
    </View>
  );
}

export function HelpModal({ visible, onClose }: HelpModalProps) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const maxCardHeight = Math.floor(Dimensions.get('window').height * 0.85);
  const text = STR.helpModal;

  const sections = [
    text.section2,
    text.section3,
    text.section4,
    text.section5,
    text.section6,
    text.section7,
    text.section8,
  ].filter(Boolean);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: 'rgba(2, 6, 23, 0.6)' }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: maxCardHeight }]}>
          <View style={styles.header}>
            <AppText style={[styles.title, { color: colors.text }]}>{text.title}</AppText>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.bg }]}>
              <AppText style={[styles.closeText, { color: colors.text }]}>{text.close}</AppText>
            </Pressable>
          </View>

          <View style={styles.bodyWrapper}>
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={[styles.bodyContent, { paddingBottom: 24 + insets.bottom }]}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator>
              <Section title={text.section1.title}>
                <AppText style={[styles.note, { color: colors.muted }]}>{text.section1.note}</AppText>
                <ExampleRow label={text.section1.correct} color="#22c55e" exampleTile={text.exampleTile} />
                <ExampleRow label={text.section1.present} color="#eab308" exampleTile={text.exampleTile} />
                <ExampleRow label={text.section1.absent} color="#64748b" exampleTile={text.exampleTile} />
              </Section>

              {sections.map((section) => (
                <Section key={section.title} title={section.title}>
                  {'line1' in section && section.line1 ? <AppText style={styles.note}>{section.line1}</AppText> : null}
                  {'line2' in section && section.line2 ? <AppText style={styles.note}>{section.line2}</AppText> : null}
                </Section>
              ))}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    alignSelf: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    minHeight: 360,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  closeBtn: {
    minHeight: 32,
    minWidth: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeText: {
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 18,
  },
  bodyWrapper: {
    flex: 1,
    minHeight: 0,
  },
  bodyScroll: {
    flex: 1,
    minHeight: 0,
  },
  bodyContent: {
    gap: 12,
    flexGrow: 1,
    paddingBottom: 8,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tile: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileText: {
    fontWeight: '800',
  },
  exampleLabel: {},
  section: {
    gap: 6,
  },
  sectionTitle: {
    fontWeight: '800',
    fontSize: 15,
    lineHeight: 22,
  },
  note: {
    color: '#64748b',
    lineHeight: 22,
  },
});
