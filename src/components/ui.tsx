import { useState, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRuntime } from '../hooks/runtime';
import { message } from '../domain/input';

export function Txt({ children, tone = 'ink', style }: PropsWithChildren<{ tone?: 'ink' | 'muted' | 'primary' | 'warning' | 'success'; style?: TextStyle }>) {
  const { theme } = useRuntime();
  return <Text style={[styles.text, { color: theme[tone] }, style]}>{children}</Text>;
}

export function Screen({ children, title, subtitle, action, modal = false }: PropsWithChildren<{ title: string; subtitle?: string; action?: ReactNode; modal?: boolean }>) {
  const { theme } = useRuntime();
  return (
    <SafeAreaView edges={modal ? ['left','right','bottom'] : ['top','left','right']} style={{ flex: 1, backgroundColor: theme.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[styles.screenTitle, { color: theme.ink }]}>{title}</Text>
              {subtitle && <Txt tone="muted" style={{ marginTop: 4 }}>{subtitle}</Txt>}
            </View>
            {action}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children }: PropsWithChildren) {
  const { theme } = useRuntime();
  return <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>{children}</View>;
}

export function Section({ children }: PropsWithChildren) {
  const { theme } = useRuntime();
  return <Text accessibilityRole="header" style={[styles.section, { color: theme.ink }]}>{children}</Text>;
}

export function Button({ label, onPress, primary = false, danger = false, disabled = false, selected, busy = false }: {
  label: string; onPress: () => void; primary?: boolean; danger?: boolean; disabled?: boolean; selected?: boolean; busy?: boolean;
}) {
  const { theme } = useRuntime();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, selected, busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: primary ? theme.primaryFill : selected ? theme.tint : theme.card,
        borderColor: primary ? theme.primaryFill : theme.line, opacity: (disabled || pressed) ? 0.65 : 1,
      }]}>
      <Text style={{ color: primary ? '#fff' : danger ? theme.warning : theme.primary, fontSize: 15, fontWeight: '600', textAlign: 'center' }}>{busy ? 'Saving…' : label}</Text>
    </Pressable>
  );
}

export function Row({ title, detail, value, onPress }: { title: string; detail?: string; value?: string; onPress?: () => void }) {
  const { theme } = useRuntime();
  const children = <><View style={{ flex: 1 }}><Txt style={{ fontWeight: '600' }}>{title}</Txt>{detail ? <Txt tone="muted" style={{ fontSize: 14 }}>{detail}</Txt> : null}</View>
    {value ? <Txt style={{ textAlign: 'right', maxWidth: '48%', fontVariant: ['tabular-nums'] }}>{value}</Txt> : null}
    {onPress ? <Txt tone="primary" style={{ fontSize: 21 }} aria-hidden>›</Txt> : null}</>;
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={[title, detail, value].filter(Boolean).join(', ')}
        onPress={onPress} style={({ pressed }) => [styles.row, { borderBottomColor: theme.line, opacity: pressed ? 0.65 : 1 }]}>{children}</Pressable>
    : <View style={[styles.row, { borderBottomColor: theme.line }]}>{children}</View>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { theme } = useRuntime();
  return <View style={{ gap: 5 }}>
    <Txt style={{ fontSize: 14, fontWeight: '600' }}>{label}</Txt>
    <TextInput {...props} accessibilityLabel={props.accessibilityLabel ?? label} placeholderTextColor={theme.muted}
      style={[styles.field, { backgroundColor: theme.card, color: theme.ink, borderColor: theme.line }, props.style]} />
  </View>;
}

export function Choices<T extends string>({ options, value, onChange }: {
  options: readonly { key: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  return <View style={styles.wrap}>{options.map(option =>
    <Button key={option.key} label={option.label} selected={value === option.key} onPress={() => onChange(option.key)} />)}</View>;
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
  scroll: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 90, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  screenTitle: { fontSize: 35, fontWeight: '600', letterSpacing: -0.9 },
  text: { fontSize: 16, lineHeight: 23 },
  section: { fontSize: 21, fontWeight: '600', letterSpacing: -0.35, marginTop: 7 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 16, gap: 10 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  wrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  button: { minHeight: 48, minWidth: 48, borderRadius: 999, paddingVertical: 10, justifyContent: 'center', paddingHorizontal: 14, borderWidth: StyleSheet.hairlineWidth },
  field: { minHeight: 49, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, fontSize: 16, paddingHorizontal: 13, paddingVertical: 10 },
});
