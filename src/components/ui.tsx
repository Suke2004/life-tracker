import { useState, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps, type TextStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRuntime } from '../hooks/runtime';
import { message } from '../domain/input';
import { usePressMotion } from '../hooks/press-motion';
import { toneColors, typography, type Tone } from '../theme/theme';
import { Sticker, type Motif } from './sticker';

export type IconName = keyof typeof Ionicons.glyphMap;

export function Icon({ name, color, size = 21 }: { name: IconName; color: string; size?: number }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} aria-hidden />;
}

export function IconButton({ name, label, onPress, disabled = false }: {
  name: IconName; label: string; onPress: () => void; disabled?: boolean;
}) {
  const { theme } = useRuntime();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, { backgroundColor: pressed ? theme.tint : theme.card, borderColor: theme.line, opacity: disabled ? 0.45 : 1 }]}>
    <Icon name={name} color={theme.primary} />
  </Pressable>;
}

export function Txt({ children, tone = 'ink', style }: PropsWithChildren<{ tone?: 'ink' | 'muted' | 'primary' | 'warning' | 'success' | 'heroInk' | 'heroMuted' | 'safetyInk' | 'cycleInk'; style?: TextStyle }>) {
  const { theme } = useRuntime();
  return <Text style={[styles.text, { color: theme[tone] }, style]}>{children}</Text>;
}

export function Screen({ children, title, subtitle, action, modal = false, tone, art }: PropsWithChildren<{
  title: string; subtitle?: string; action?: ReactNode; modal?: boolean; tone?: Tone; art?: Motif;
}>) {
  const { theme } = useRuntime();
  const insets = useSafeAreaInsets();
  const swatch = tone ? toneColors(theme.dark, tone) : undefined;
  const { fontScale, width } = useWindowDimensions();
  const stacked = fontScale >= 1.4 || width < 342;
  return (
    <SafeAreaView edges={modal ? ['left','right','bottom'] : ['top','left','right']} style={{ flex: 1, backgroundColor: theme.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingBottom: modal ? 28 : 86 + insets.bottom }]}>
          <View style={[styles.header, swatch && { backgroundColor: swatch.surface, borderRadius: 23, padding: 14 },
            stacked && Boolean(action) && { flexDirection: 'column', alignItems: 'stretch' }]}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[styles.screenTitle, { color: swatch?.ink ?? theme.ink }]}>{title}</Text>
              {subtitle && <Txt tone="muted" style={{ marginTop: 4 }}>{subtitle}</Txt>}
            </View>
            {art && swatch && !stacked && <Sticker motif={art} ink={swatch.ink} accent={swatch.accent} size={64} />}
            {action}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, tone }: PropsWithChildren<{ tone?: Tone }>) {
  const { theme } = useRuntime();
  const swatch = tone ? toneColors(theme.dark, tone) : undefined;
  return <View style={[styles.card, { backgroundColor: swatch?.surface ?? theme.card, borderColor: swatch?.surface ?? theme.line }]}>{children}</View>;
}

export function Section({ children }: PropsWithChildren) {
  const { theme } = useRuntime();
  return <Text accessibilityRole="header" style={[styles.section, { color: theme.ink }]}>{children}</Text>;
}

export function Button({ label, icon, onPress, primary = false, danger = false, disabled = false, selected, busy = false, tone }: {
  label: string; icon?: IconName; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; selected?: boolean; busy?: boolean; tone?: Tone;
}) {
  const { theme } = useRuntime();
  const { scale, ...press } = usePressMotion();
  const swatch = tone ? toneColors(theme.dark, tone) : undefined;
  const fill = swatch?.fill ?? theme.primaryFill;
  const color = primary ? '#fff' : danger ? theme.warning : swatch?.ink ?? theme.primary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={busy ? 'Saving…' : label} accessibilityState={{ disabled: disabled || busy, selected, busy }}
      disabled={disabled || busy} onPress={onPress} {...press}
      style={({ pressed }) => [styles.button, {
        backgroundColor: primary ? fill : selected || pressed ? (swatch?.surface ?? theme.tint) : theme.card,
        borderColor: primary ? fill : selected ? (swatch?.ink ?? theme.primary) : theme.line, opacity: disabled ? 0.52 : pressed && primary ? 0.92 : 1,
      }]}>
      <Animated.View style={[styles.buttonContents, { transform: [{ scale }] }]}>
        {busy ? <ActivityIndicator color={color} size="small" /> : icon && <Icon name={icon} color={color} size={18} />}
        <Text style={[styles.buttonLabel, { color }]}>{busy ? 'Saving…' : label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function Row({ title, detail, value, icon, onPress, tone }: {
  title: string; detail?: string; value?: string; icon?: IconName; onPress?: () => void; tone?: Tone;
}) {
  const { theme } = useRuntime();
  const swatch = tone ? toneColors(theme.dark, tone) : undefined;
  const children = <>{icon && <View style={[styles.rowIcon, { backgroundColor: swatch?.surface ?? theme.tint }]}><Icon name={icon} color={swatch?.ink ?? theme.primary} size={18} /></View>}
    <View style={{ flex: 1 }}><Txt style={{ fontFamily: typography.strong }}>{title}</Txt>{detail ? <Txt tone="muted" style={{ fontSize: 14 }}>{detail}</Txt> : null}</View>
    {value ? <Txt style={{ textAlign: 'right', maxWidth: '48%', fontVariant: ['tabular-nums'] }}>{value}</Txt> : null}
    {onPress ? <Icon color={theme.primary} name="chevron-forward" size={17} /> : null}</>;
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={[title, detail, value].filter(Boolean).join(', ')}
        onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: theme.line, opacity: pressed ? 0.65 : 1 }]}>{children}</Pressable>
    : <View style={[styles.row, { borderBottomColor: theme.line }]}>{children}</View>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = useRuntime();
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 5 }}>
    <Txt style={{ fontSize: 14, fontFamily: typography.strong }}>{label}</Txt>
    <TextInput {...props} accessibilityLabel={props.accessibilityLabel ?? label} placeholderTextColor={theme.muted}
      selectionColor={theme.primary} onFocus={event => { setFocused(true); props.onFocus?.(event); }}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }}
      style={[styles.field, { backgroundColor: focused ? theme.tint : theme.canvas, color: theme.ink,
        borderColor: focused ? theme.primary : theme.line }, props.style]} />
  </View>;
}

export function Choices<T extends string>({ options, value, onChange }: {
  options: readonly { key: T; label: string; icon?: IconName; tone?: Tone }[]; value: T; onChange: (value: T) => void;
}) {
  return <View style={styles.wrap}>{options.map(option =>
    <Button key={option.key} label={option.label} icon={option.icon} tone={option.tone}
      selected={value === option.key} onPress={() => onChange(option.key)} />)}</View>;
}

export function State({ loading, error, retry }: { loading?: boolean; error?: boolean; retry?: () => void }) {
  const { theme } = useRuntime();
  if (error) return <Card><Txt tone="warning">Could not load this view.</Txt>{retry && <Button label="Retry" onPress={retry} />}</Card>;
  return loading ? <ActivityIndicator accessibilityLabel="Loading" color={theme.primary} /> : null;
}

export function Empty({ children }: PropsWithChildren) {
  return <Card><Txt tone="muted">{children}</Txt></Card>;
}

export function Failure({ error }: { error: string }) {
  const { theme } = useRuntime();
  return error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
    style={[styles.text, { color: theme.warning, fontWeight: '600' }]}>{error}</Text> : null;
}

export function confirm(title: string, description: string, action: () => void, label = 'Confirm', destructive = false) {
  Alert.alert(title, description, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: destructive ? 'destructive' : 'default', onPress: action }], { cancelable: true });
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lock] = useState(() => ({ active: false }));
  async function run(action: () => Promise<void>) {
    if (lock.active) return;
    lock.active = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(message(err)); }
    finally { lock.active = false; setBusy(false); }
  }
  return { run, busy, error };
}

export const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 17, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  screenTitle: { fontSize: 36, lineHeight: 41, fontFamily: typography.heading, letterSpacing: -1.35 },
  text: { fontSize: 16, lineHeight: 23, fontFamily: typography.body },
  section: { fontSize: 22, lineHeight: 28, fontFamily: typography.strong, letterSpacing: -0.45, marginTop: 7 },
  card: { borderWidth: 1, borderRadius: 23, padding: 16, gap: 11 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  wrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  button: { minHeight: 48, minWidth: 48, borderRadius: 17, paddingVertical: 10, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 14, borderWidth: 1 },
  buttonContents: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  buttonLabel: { fontSize: 15, fontFamily: typography.strong, textAlign: 'center', flexShrink: 1 },
  iconButton: { width: 48, height: 48, borderWidth: 1, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rowIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  field: { minHeight: 49, borderWidth: 1, borderRadius: 14, fontSize: 16, fontFamily: typography.body, paddingHorizontal: 13, paddingVertical: 10 },
});
