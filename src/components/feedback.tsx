import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRuntime } from '../hooks/runtime';
import { toneColors, typography, type Tone } from '../theme/theme';
import { Sticker, type Motif } from './sticker';
import { detailCount, moneyPieces } from '../domain/action-detail';

const cues = {
  income: ['gold', 'pig'], expense: ['gold', 'pig'], transfer: ['gold', 'wallet'], account: ['gold', 'wallet'],
  savings: ['mint', 'flag'], journal: ['rose', 'bloom'], cycle: ['rose', 'calendar'],
  water: ['blue', 'water'], sleep: ['lilac', 'moon'], medicine: ['mint', 'pill'],
  task: ['lilac', 'calendar'], done: ['lilac', 'check'], reminder: ['lilac', 'clock'],
  safety: ['mint', 'shield'], contact: ['mint', 'contact'], location: ['mint', 'pin'],
  settings: ['lilac', 'swatches'], backup: ['blue', 'box'], report: ['blue', 'chart'],
  remove: ['lilac', 'trash'], welcome: ['rose', 'bloom'],
} satisfies Record<string, [Tone, Motif]>;

type Cue = keyof typeof cues;
type Detail = { paise?: number; count?: number; operation?: 'edit' | 'delete' | 'complete' | 'pause'; level?: number };
type Notice = { cue: Cue; label: string; detail?: Detail; id: number };
const Feedback = createContext<(cue: Cue, label: string, detail?: Detail) => void>(() => {});

export function useFeedback() { return useContext(Feedback); }

export function FeedbackProvider({ children }: PropsWithChildren) {
  const [notice, setNotice] = useState<Notice>();
  const sequence = useRef(0);
  const show = useCallback((cue: Cue, label: string, detail?: Detail) => {
    setNotice({ cue, label, detail, id: ++sequence.current });
  }, []);
  const dismiss = useCallback((id: number) => {
    setNotice(current => current?.id === id ? undefined : current);
  }, []);

  return <Feedback.Provider value={show}>
    {children}
    {notice && <FeedbackNotice key={notice.id} notice={notice} dismiss={dismiss} />}
  </Feedback.Provider>;
}

function FeedbackNotice({ notice, dismiss }: { notice: Notice; dismiss: (id: number) => void }) {
  const { theme, reduceMotion } = useRuntime();
  const { bottom } = useSafeAreaInsets();
  const timeline = useRef(new Animated.Value(0)).current;
  const [tone, motif] = cues[notice.cue];
  const colors = toneColors(theme.dark, tone);

  useEffect(() => {
    if (reduceMotion) {
      const timer = setTimeout(() => dismiss(notice.id), 2300);
      return () => clearTimeout(timer);
    }
    const animation = Animated.sequence([
      Animated.timing(timeline, { toValue: 1, duration: 720, easing: Easing.linear, useNativeDriver: true }),
      Animated.delay(1450),
      Animated.timing(timeline, { toValue: 2, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => { if (finished) dismiss(notice.id); });
    return () => animation.stop();
  }, [dismiss, notice.id, reduceMotion, timeline]);

  return <View pointerEvents="none" style={[styles.position, { bottom: bottom + 78 }]}>
    <Animated.View style={[styles.notice, { backgroundColor: theme.card, borderColor: theme.line }, !reduceMotion && {
      opacity: timeline.interpolate({ inputRange: [0, 0.23, 1, 2], outputRange: [0, 1, 1, 0] }),
      transform: [{ translateY: timeline.interpolate({ inputRange: [0, 0.31, 1, 2], outputRange: [16, 0, 0, 7] }) }],
    }]}>
      <View style={[styles.art, { backgroundColor: colors.surface }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <FeedbackArt cue={notice.cue} detail={notice.detail} motif={motif} ink={colors.ink} accent={colors.accent} timeline={timeline} motion={!reduceMotion} />
      </View>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.label, { color: theme.ink }]}>{notice.label}</Text>
    </Animated.View>
  </View>;
}

type Path = 'drop' | 'out' | 'across' | 'rise' | 'stamp' | 'slide';
const effects = {
  income: ['coin', 'drop'], expense: ['coin', 'out'], transfer: ['coin', 'across'], account: ['note', 'drop'],
  savings: ['spark', 'rise'], journal: ['bloom', 'rise'], cycle: ['drop', 'stamp'],
  water: ['drop', 'drop'], sleep: ['spark', 'rise'], medicine: ['check', 'stamp'],
  task: ['calendar', 'slide'], done: ['check', 'stamp'], reminder: ['clock', 'rise'],
  safety: ['check', 'stamp'], contact: ['contact', 'slide'], location: ['pin', 'drop'],
  settings: ['swatches', 'slide'], backup: ['journal', 'drop'], report: ['chart', 'rise'],
  remove: ['receipt', 'drop'], welcome: ['spark', 'rise'],
} satisfies Record<Cue, [Motif, Path]>;

const paths: Record<Path, [number[], number[]]> = {
  drop: [[-9, -3, 0], [-23, -11, 6]],
  out: [[-2, 13, 24], [5, -13, -12]],
  across: [[-20, -2, 20], [6, -15, 6]],
  rise: [[-2, 6, 14], [6, -10, -23]],
  stamp: [[16, 16, 16], [-11, -14, -4]],
  slide: [[21, 9, -1], [-14, -10, -4]],
};

function FeedbackArt({ cue, detail, motif, ink, accent, timeline, motion }: {
  cue: Cue; detail?: Detail; motif: Motif; ink: string; accent: string; timeline: Animated.Value; motion: boolean;
}) {
  const [defaultProp, defaultPath] = effects[cue];
  const operation = detail?.operation;
  const monetary = detail?.paise !== undefined && detail.paise !== 0;
  const prop = operation === 'pause' ? 'clock' : operation === 'edit' && !monetary ? 'pencil'
    : operation === 'complete' && !monetary ? 'check' : defaultProp;
  const path = operation === 'delete' ? 'out' : operation === 'pause' ? 'stamp' : defaultPath;
  const pieces: Motif[] = monetary ? moneyPieces(detail.paise!) : Array<Motif>(detailCount(detail?.count)).fill(prop);
  if (monetary && detail?.level) pieces.push('spark');
  if (monetary && operation === 'edit') pieces.unshift('pencil');
  const tilt = path === 'across' || path === 'slide' ? '12deg' : path === 'rise' ? '-8deg' : '0deg';
  const artSize = 69;

  return <>
    <Animated.View style={motion ? { transform: [
      { scale: timeline.interpolate({ inputRange: [0, 0.36, 0.64, 1, 2], outputRange: [0.86, 1, path === 'stamp' ? 0.93 : 1.08, 1, 1] }) },
      { rotate: timeline.interpolate({ inputRange: [0, 0.61, 1, 2], outputRange: ['0deg', tilt, '0deg', '0deg'] }) },
    ] } : undefined}>
      {cue === 'transfer' && operation !== 'delete' ? <View style={{ width: artSize, height: artSize }}>
        {[-2, 27].map(left => <View key={left} style={{ position: 'absolute', left, bottom: 4 }}>
          <Sticker motif="wallet" ink={ink} accent={accent} size={42} simple />
        </View>)}
      </View> : <Sticker motif={operation === 'delete' ? 'trash' : motif} ink={ink} accent={accent} size={artSize} />}
    </Animated.View>
    {motion && pieces.map((piece, index) => {
      const delay = index * Math.min(0.072, 0.34 / Math.max(1, pieces.length - 1));
      const spread = (index - (pieces.length - 1) / 2) * 3.5;
      const [x, y] = paths[piece === 'spark' && detail?.level ? 'rise' : piece === 'pencil' ? 'slide' : path];
      return <Animated.View key={index} style={[styles.prop, {
        left: piece === 'note' ? 20 : 24,
        opacity: timeline.interpolate({ inputRange: [0, 0.08 + delay, 0.19 + delay, 0.5 + delay, 0.63 + delay, 2], outputRange: [0, 0, 1, 1, 0, 0] }),
        transform: [
          { translateX: timeline.interpolate({ inputRange: [0.08 + delay, 0.34 + delay, 0.62 + delay], outputRange: x.map(value => value + spread), extrapolate: 'clamp' }) },
          { translateY: timeline.interpolate({ inputRange: [0.08 + delay, 0.34 + delay, 0.62 + delay], outputRange: y, extrapolate: 'clamp' }) },
          { rotate: timeline.interpolate({ inputRange: [0.08 + delay, 0.62 + delay], outputRange: ['-19deg', (16 + spread) + 'deg'], extrapolate: 'clamp' }) },
        ],
      }]}><Sticker motif={piece} ink={ink} accent={accent} size={piece === 'note' ? 27 : 19} simple /></Animated.View>;
    })}
  </>;
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 30, elevation: 15 },
  notice: { width: '100%', maxWidth: 350, padding: 6, paddingRight: 15, minHeight: 68, borderRadius: 21,
    borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
    shadowColor: '#291631', shadowRadius: 15, shadowOpacity: 0.16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  art: { width: 69, height: 65, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  prop: { position: 'absolute', top: 19 },
  label: { fontFamily: typography.strong, fontSize: 15, flex: 1, paddingVertical: 4 },
});
