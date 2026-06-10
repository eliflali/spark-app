import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Share,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import * as Haptics from 'expo-haptics';
import type { SparkAnalysisResult } from '@/src/services/openAiService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function parseParams(raw: string | string[] | undefined): string {
  if (!raw) return '';
  return Array.isArray(raw) ? raw[0] : raw;
}

// ── Loading Orb Component ──────────────────────────────────────────────────────

function LoadingOrb() {
  const pulse = useSharedValue(0);
  const rotate = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    rotate.value = withRepeat(
      withTiming(1, { duration: 6000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(pulse.value, [0, 1], [0.88, 1.08]) },
    ],
    opacity: interpolate(pulse.value, [0, 1], [0.7, 1]),
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${interpolate(rotate.value, [0, 1], [0, 360])}deg` },
    ],
  }));

  return (
    <View style={styles.orbWrapper}>
      <Animated.View style={[styles.orbRing, ringStyle]}>
        <LinearGradient
          colors={['#F59E0B', '#7C3AED', '#F59E0B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
      <Animated.View style={[styles.orbCore, orbStyle]}>
        <LinearGradient
          colors={['#1E293B', '#0F172A']}
          style={StyleSheet.absoluteFillObject}
        />
        <Ionicons name="sparkles" size={28} color="#F59E0B" />
      </Animated.View>
    </View>
  );
}

// ── Metric Ring Component ──────────────────────────────────────────────────────

function MetricRing({
  value,
  label,
  color,
  delay = 0,
}: {
  value: number;
  label: string;
  color: string;
  delay?: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring(value, { damping: 18, stiffness: 60, mass: 1.2 });
  }, [value]);

  const SIZE = 112;
  const STROKE = 7;
  const RADIUS = (SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={styles.metricCard}
    >
      {/* Glass card bg */}
      <BlurView tint="dark" intensity={18} style={StyleSheet.absoluteFillObject} />
      <LinearGradient
        colors={['rgba(255,255,255,0.04)', 'rgba(255,255,255,0.01)']}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.metricInner}>
        {/* Circular SVG-like visual using View */}
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          {/* Background track */}
          <View
            style={[
              styles.ringTrack,
              { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderColor: 'rgba(255,255,255,0.07)' },
            ]}
          />
          {/* Value display in center */}
          <View style={styles.ringCenter}>
            <Text style={[styles.metricNumber, { color }]}>{value}</Text>
            <Text style={styles.metricPercent}>/ 100</Text>
          </View>
          {/* Arc indicator using absolute positioned bar */}
          <View
            style={[
              styles.ringArc,
              {
                width: SIZE,
                height: SIZE,
                borderRadius: SIZE / 2,
                borderColor: color,
                // Approximate the filled portion via border dashes — React Native
                // doesn't natively support SVG stroke, so we use a border trick.
                borderTopColor: value > 75 ? color : 'transparent',
                borderRightColor: value > 50 ? color : 'transparent',
                borderBottomColor: value > 25 ? color : 'transparent',
                borderLeftColor: value > 0 ? color : 'transparent',
                opacity: 0.85,
              },
            ]}
          />
        </View>
        <Text style={styles.metricLabel}>{label}</Text>
        {/* Progress bar as secondary indicator */}
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                backgroundColor: color,
                width: `${value}%`,
                shadowColor: color,
                shadowOpacity: 0.6,
                shadowRadius: 6,
              },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────

export default function AnalysisResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    resultJson?: string;
    partner1Name?: string;
    partner2Name?: string;
    question?: string;
    error?: string;
  }>();

  const [result, setResult] = useState<SparkAnalysisResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const partner1Name = parseParams(params.partner1Name) || 'You';
  const partner2Name = parseParams(params.partner2Name) || 'Partner';
  const question = parseParams(params.question);

  useEffect(() => {
    if (params.error) {
      setLoadError(parseParams(params.error));
      return;
    }
    const raw = parseParams(params.resultJson);
    if (!raw) {
      setResult(null);
      return;
    }
    try {
      setResult(JSON.parse(raw) as SparkAnalysisResult);
      setLoadError(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setLoadError('Could not parse the analysis result.');
    }
  }, [params.resultJson, params.error]);

  const handleShare = async () => {
    if (!result) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message:
          `✦ Spark AI Mirror\n\n` +
          `${result.ai_mirror_insight}\n\n` +
          `Tonight: ${result.action_item}\n\n` +
          `Semantic Alignment: ${result.metrics.semantic_alignment}/100\n` +
          `Vulnerability: ${result.metrics.vulnerability_level}/100`,
      });
    } catch {}
  };

  const isLoading = !result && !loadError;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Background gradient mesh */}
      <LinearGradient
        colors={['#0B111E', '#0F172A', '#090E19']}
        style={StyleSheet.absoluteFillObject}
      />
      {/* Ambient glow spots */}
      <View style={[styles.glowSpot, { top: -60, left: -60, backgroundColor: 'rgba(124,58,237,0.12)' }]} />
      <View style={[styles.glowSpot, { bottom: 80, right: -80, backgroundColor: 'rgba(245,158,11,0.09)' }]} />

      {/* Header */}
      <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={22} color="#94A3B8" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Ionicons name="sparkles" size={13} color="#F59E0B" />
          <Text style={styles.headerTitle}>Spark AI Mirror</Text>
        </View>
        <View style={{ width: 36 }} />
      </Animated.View>

      {isLoading ? (
        // ── Loading State ────────────────────────────────────────────────────
        <View style={styles.loadingContainer}>
          <LoadingOrb />
          <Animated.View entering={FadeInUp.delay(200).springify()} style={{ alignItems: 'center', gap: 8 }}>
            <Text style={styles.loadingTitle}>Analysing your connection…</Text>
            <Text style={styles.loadingSubtitle}>
              Spark AI is decoding your relational syntax
            </Text>
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(500).springify()} style={styles.loadingDots}>
            {[0, 1, 2].map((i) => (
              <LoadingDot key={i} delay={i * 220} />
            ))}
          </Animated.View>
        </View>
      ) : loadError ? (
        // ── Error State ──────────────────────────────────────────────────────
        <Animated.View entering={FadeInDown.springify()} style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="cloud-offline-outline" size={32} color="#FB7185" />
          </View>
          <Text style={styles.errorTitle}>Analysis Unavailable</Text>
          <Text style={styles.errorBody}>{loadError}</Text>
          <TouchableOpacity style={styles.doneBtn} onPress={() => router.back()}>
            <Text style={styles.doneBtnText}>Go Back</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : result ? (
        // ── Results State ────────────────────────────────────────────────────
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Question context */}
          <Animated.View entering={FadeInDown.delay(80).springify()} style={styles.questionBadge}>
            <Text style={styles.questionBadgeLabel}>Today's Question</Text>
            <Text style={styles.questionText} numberOfLines={2}>
              {question}
            </Text>
          </Animated.View>

          {/* ── Metric Cards ── */}
          <View style={styles.metricsRow}>
            <MetricRing
              value={result.metrics.semantic_alignment}
              label="Semantic Alignment"
              color="#F59E0B"
              delay={150}
            />
            <MetricRing
              value={result.metrics.vulnerability_level}
              label="Vulnerability Level"
              color="#A78BFA"
              delay={280}
            />
          </View>

          {/* ── AI Mirror Insight Card ── */}
          <Animated.View
            entering={FadeInDown.delay(380).springify()}
            style={styles.insightCard}
          >
            <BlurView tint="dark" intensity={22} style={StyleSheet.absoluteFillObject} />
            <LinearGradient
              colors={['rgba(124,58,237,0.12)', 'rgba(245,158,11,0.05)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.insightBorder} />
            <View style={styles.insightContent}>
              <View style={styles.insightHeader}>
                <View style={styles.insightIconWrap}>
                  <Ionicons name="eye" size={14} color="#F59E0B" />
                </View>
                <Text style={styles.insightHeaderText}>AI Mirror Insight</Text>
              </View>
              <Text style={styles.insightBody}>{result.ai_mirror_insight}</Text>
            </View>
          </Animated.View>

          {/* ── Action Item Card ── */}
          <Animated.View
            entering={FadeInDown.delay(500).springify()}
            style={styles.actionCard}
          >
            <LinearGradient
              colors={['rgba(245,158,11,0.18)', 'rgba(245,158,11,0.07)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.actionContent}>
              <View style={styles.actionHeader}>
                <Ionicons name="moon" size={14} color="#F59E0B" />
                <Text style={styles.actionHeaderText}>Tonight's Micro-Mission</Text>
              </View>
              <Text style={styles.actionBody}>"{result.action_item}"</Text>
              <View style={styles.partnerChips}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{partner1Name}</Text>
                </View>
                <Ionicons name="heart" size={10} color="#F59E0B" />
                <View style={styles.chip}>
                  <Text style={styles.chipText}>{partner2Name}</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* ── Bottom Buttons ── */}
          <Animated.View entering={FadeInDown.delay(600).springify()} style={styles.bottomActions}>
            <TouchableOpacity
              onPress={handleShare}
              style={styles.shareBtn}
              activeOpacity={0.8}
            >
              <Ionicons name="share-outline" size={17} color="#F59E0B" />
              <Text style={styles.shareBtnText}>Share to Story</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }}
              style={styles.doneBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      ) : null}
    </View>
  );
}

// ── Loading Dot ────────────────────────────────────────────────────────────────

function LoadingDot({ delay }: { delay: number }) {
  const opacity = useSharedValue(0.2);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.2, { duration: 500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const dotStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  // We can't use delay inside the effect easily so just mount with a timeout
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  if (!visible) return <View style={styles.dot} />;
  return <Animated.View style={[styles.dot, dotStyle]} />;
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B111E',
  },
  glowSpot: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 60 : 44,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // ── Loading ──
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingHorizontal: 32,
  },
  orbWrapper: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    opacity: 0.6,
  },
  orbCore: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.25)',
  },
  loadingTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  loadingSubtitle: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
  loadingDots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
  },
  // ── Error ──
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(251,113,133,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.2)',
  },
  errorTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorBody: {
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
  // ── Results ──
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
    gap: 16,
  },
  questionBadge: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  questionBadgeLabel: {
    color: '#F59E0B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  questionText: {
    color: '#CBD5E1',
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  // Metrics
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    minHeight: 190,
  },
  metricInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 10,
  },
  ringTrack: {
    position: 'absolute',
    borderWidth: 7,
  },
  ringArc: {
    position: 'absolute',
    borderWidth: 7,
    transform: [{ rotate: '-90deg' }],
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricNumber: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
  },
  metricPercent: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
    marginTop: -2,
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.3,
    lineHeight: 15,
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  // Insight card
  insightCard: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(124,58,237,0.2)',
    position: 'relative',
  },
  insightBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(124,58,237,0.35)',
  },
  insightContent: {
    padding: 22,
    gap: 14,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insightIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(245,158,11,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightHeaderText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  insightBody: {
    color: '#CBD5E1',
    fontSize: 15,
    lineHeight: 24,
    letterSpacing: 0.1,
  },
  // Action card
  actionCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.22)',
  },
  actionContent: {
    padding: 20,
    gap: 12,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionHeaderText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  actionBody: {
    color: '#F8FAFC',
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '600',
    letterSpacing: -0.2,
    fontStyle: 'italic',
  },
  partnerChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  chip: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.2)',
  },
  chipText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '700',
  },
  // Bottom buttons
  bottomActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    backgroundColor: 'rgba(245,158,11,0.08)',
    paddingVertical: 15,
  },
  shareBtnText: {
    color: '#F59E0B',
    fontSize: 15,
    fontWeight: '700',
  },
  doneBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#F59E0B',
    paddingVertical: 15,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  doneBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
