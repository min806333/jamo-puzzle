import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { STR } from '@/utils/strings';
import { useAppColors } from '@/utils/theme';

interface OnboardingModalProps {
  visible: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

export function OnboardingModal({ visible, onComplete, onSkip }: OnboardingModalProps) {
  const colors = useAppColors();
  const [index, setIndex] = useState(0);
  const slides = STR.onboarding.slides;
  const isLast = index === slides.length - 1;
  const slide = useMemo(() => slides[index], [index, slides]);

  const goNext = () => {
    if (isLast) {
      setIndex(0);
      onComplete();
      return;
    }
    setIndex((prev) => Math.min(prev + 1, slides.length - 1));
  };

  const handleSkip = () => {
    setIndex(0);
    onSkip();
  };

  return (
    <Modal visible={visible} animationType='fade' transparent onRequestClose={handleSkip}>
      <Pressable style={[styles.backdrop, { backgroundColor: 'rgba(2, 6, 23, 0.65)' }]} onPress={handleSkip}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.stepRow}>
            <AppText style={[styles.stepText, { color: colors.muted }]}>{index + 1} / {slides.length}</AppText>
            <Pressable onPress={handleSkip}>
              <AppText style={[styles.skipTop, { color: colors.muted }]}>{STR.onboarding.skipTop}</AppText>
            </Pressable>
          </View>

          <AppText style={[styles.title, { color: colors.text }]}>{slide.title}</AppText>
          <AppText style={[styles.body, { color: colors.muted }]}>{slide.body}</AppText>

          <View style={styles.dotRow}>
            {slides.map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i === index ? colors.text : colors.border }]} />
            ))}
          </View>

          <View style={styles.footer}>
            <Pressable style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.bg }]} onPress={handleSkip}>
              <AppText style={[styles.secondaryText, { color: colors.text }]}>{STR.onboarding.skip}</AppText>
            </Pressable>
            <Pressable style={[styles.primaryBtn, { backgroundColor: colors.text }]} onPress={goNext}>
              <AppText style={[styles.primaryText, { color: colors.bg }]}>{isLast ? STR.onboarding.start : STR.onboarding.next}</AppText>
            </Pressable>
          </View>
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
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  stepRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
  },
  skipTop: {
    fontWeight: '700',
    fontSize: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  body: {
    lineHeight: 22,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    paddingVertical: 12,
  },
  primaryText: {
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  secondaryText: {
    fontWeight: '700',
  },
});
