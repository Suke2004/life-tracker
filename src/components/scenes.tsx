import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRuntime } from '../hooks/runtime';
import { usePressMotion } from '../hooks/press-motion';
import { toneColors, typography, type Tone } from '../theme/theme';
import { Icon, type IconName } from './ui';
import { Sticker, type Motif } from './sticker';

export function Scene({ tone, art, label, headline, detail, children }: PropsWithChildren<{
  tone: Tone; art: Motif; label?: string; headline: string; detail?: string;
}>) {
  const { theme } = useRuntime();
  const { width, fontScale } = useWindowDimensions();
  const swatch = toneColors(theme.dark, tone);
  const showArt = width >= 330 && fontScale < 1.42;
  const artSize = Math.min(148, width * 0.37);
  return <View style={[styles.scene, { backgroundColor: swatch.surface }]}>
    {showArt && <View pointerEvents="none" style={[styles.sceneArt, { right: 3 }]}>
      <Sticker motif={art} ink={swatch.ink} accent={swatch.accent} size={artSize} />
    </View>}
    <View style={[styles.sceneCopy, showArt && { marginRight: artSize - 25 }]}>
      {label && <Text style={[styles.label, { color: swatch.ink }]}>{label}</Text>}
      <Text accessibilityRole="header" style={[styles.headline, { color: swatch.ink }]}>{headline}</Text>
      {detail && <Text style={[styles.detail, { color: swatch.ink }]}>{detail}</Text>}
      {children}
    </View>
  </View>;
}

export type TileItem<T extends string = string> = {
  key: T; label: string; art: Motif; tone: Tone; detail?: string; icon?: IconName;
};

export function Tiles<T extends string>({ items, value, onChange }: {
  items: readonly TileItem<T>[]; value?: T; onChange: (value: T) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 340 || fontScale >= 1.4;
  return <View style={styles.tiles}>
    {items.map(item => <Tile key={item.key} item={item} selected={value === undefined ? undefined : item.key === value}
      stacked={compact} onPress={() => onChange(item.key)} />)}
  </View>;
}

function Tile({ item, selected, stacked, onPress }: { item: TileItem; selected?: boolean; stacked: boolean; onPress: () => void }) {
  const { theme } = useRuntime();
  const swatch = toneColors(theme.dark, item.tone);
  const { scale, ...press } = usePressMotion();
  return <Pressable accessibilityRole="button" accessibilityLabel={item.label} accessibilityHint={item.detail}
    accessibilityState={{ selected }} onPress={onPress} {...press}
    style={({ pressed }) => [styles.tile, { flexBasis: stacked ? '100%' : '44%',
      backgroundColor: pressed ? theme.card : swatch.surface, borderColor: selected ? swatch.ink : swatch.surface }]}>
    <Animated.View style={[styles.tileBody, { transform: [{ scale }] }]}>
      <Sticker motif={item.art} ink={swatch.ink} accent={swatch.accent} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: swatch.ink }]}>{item.label}</Text>
        {item.detail && <Text style={[styles.detail, { color: swatch.ink, fontSize: 12, lineHeight: 16 }]}>{item.detail}</Text>}
      </View>
      {selected && <Icon name="checkmark" size={15} color={swatch.ink} />}
    </Animated.View>
  </Pressable>;
}

export function Fold({ label, hint, icon = 'options-outline', children, initialOpen = false, active = false }: PropsWithChildren<{
  label: string; hint?: string; icon?: IconName; initialOpen?: boolean; active?: boolean;
}>) {
  const { theme, reduceMotion } = useRuntime();
  const [open, setOpen] = useState(initialOpen);
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!open || reduceMotion !== false) { opacity.setValue(1); return; }
    opacity.setValue(0.4);
    const reveal = Animated.timing(opacity, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true });
    reveal.start();
    return () => reveal.stop();
  }, [open, reduceMotion, opacity]);

  return <View style={[styles.fold, { backgroundColor: theme.card, borderColor: theme.line }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
      accessibilityState={{ expanded: open }} onPress={() => setOpen(current => !current)}
      style={({ pressed }) => [styles.foldButton, { backgroundColor: pressed || active ? theme.tint : theme.card }]}>
      <Icon name={icon} color={theme.primary} size={20} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: theme.ink }]}>{label}</Text>
        {hint && <Text style={[styles.detail, { color: theme.muted, fontSize: 12, lineHeight: 17 }]}>{hint}</Text>}
      </View>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.primary} size={16} />
    </Pressable>
    <Animated.View accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[styles.foldBody, { display: open ? 'flex' : 'none', opacity }]}>{children}</Animated.View>
  </View>;
}

export function SectionSwap({ selection, children }: { selection: string; children: ReactNode }) {
  const { reduceMotion } = useRuntime();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion !== false) { progress.setValue(1); return; }
    progress.setValue(0);
    const reveal = Animated.timing(progress, { toValue: 1, duration: 210, easing: Easing.out(Easing.quad), useNativeDriver: true });
    reveal.start();
    return () => reveal.stop();
  }, [selection, reduceMotion, progress]);
  return <Animated.View style={{ gap: 14, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }] }}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  scene: { minHeight: 134, borderRadius: 28, overflow: 'hidden', justifyContent: 'center' },
  sceneArt: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  sceneCopy: { padding: 17, alignItems: 'flex-start', gap: 5 },
  label: { fontFamily: typography.strong, fontSize: 15, lineHeight: 20 },
  headline: { fontFamily: typography.heading, fontSize: 30, lineHeight: 34, letterSpacing: -0.65 },
  detail: { fontFamily: typography.body, fontSize: 14, lineHeight: 19 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, borderRadius: 19, borderWidth: 1.5, justifyContent: 'center', minHeight: 57, padding: 4 },
  tileBody: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 6 },
  fold: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  foldButton: { minHeight: 53, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 13, gap: 9 },
  foldBody: { paddingHorizontal: 13, paddingBottom: 13, paddingTop: 4, gap: 10 },
});
