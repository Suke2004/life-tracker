import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Button, Card, Choices, Failure, Field, Icon, Screen, Section, styles, Txt, useAction } from '../src/components/ui';
import { ReminderSettings } from '../src/features/schedule/reminder-settings';
import { BackupControls } from '../src/features/backup/backup-controls';
import { applyProtection, authenticate } from '../src/features/privacy/app-protection';
import { deviceZone } from '../src/domain/time';
import { useRuntime } from '../src/hooks/runtime';
import { homeOptions, paletteOptions, updateSettings, writeDeviceLock, type Settings } from '../src/services/settings';
import { getTheme, typography } from '../src/theme/theme';
import { SectionSwap, Tiles } from '../src/components/scenes';
import { useFeedback } from '../src/components/feedback';

const views = [
  { key: 'personal', label: 'Personalize', art: 'swatches', tone: 'rose' },
  { key: 'routine', label: 'Routines', art: 'calendar', tone: 'lilac' },
  { key: 'privacy', label: 'Privacy', art: 'shield', tone: 'blue' },
  { key: 'safety', label: 'Safety', art: 'contact', tone: 'mint' },
] as const;
type ViewKey = (typeof views)[number]['key'];

export default function SettingsRoute() {
  const { view } = useLocalSearchParams<{ view?: ViewKey }>();
  return <SettingsView key={view} initial={views.find(item => item.key === view)?.key ?? 'personal'} />;
}

function SettingsView({ initial }: { initial: ViewKey }) {
  const [view, setView] = useState(initial);
  return <Screen title="Settings" modal tone="lilac" art="swatches">
    <Tiles items={views} value={view} onChange={setView} />
    <SectionSwap selection={view}>
    {view === 'personal' && <Personal />}
    {view === 'routine' && <Routine />}
    {view === 'privacy' && <><Privacy /><BackupControls /></>}
    {view === 'safety' && <Emergency />}
    </SectionSwap>
  </Screen>;
}

function usePreferences() {
  const { db, settings, reload } = useRuntime();
  const feedback = useFeedback();
  const [draft, setDraft] = useState(settings);
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSaved(false);
    setDraft(current => ({ ...current, [key]: value }));
  }
  function save(values: Partial<Settings>) {
    void run(async () => {
      if (!db) return;
      await updateSettings(db, values);
      await reload();
      setSaved(true);
      feedback('settings', 'Preferences saved.', { count: Object.keys(values).length });
    });
  }
  return { draft, saved, busy, error, change, save };
}

function Personal() {
  const { theme } = useRuntime();
  const { draft, saved, busy, error, change, save } = usePreferences();
  return <>
    <Section>Your look</Section>
    <Card tone="lilac">
      <Field label="Name on Home (optional)" value={draft.displayName} onChangeText={value => change('displayName', value)} maxLength={30} />
      <Txt tone="muted">Color palette</Txt>
      <View style={styles.wrap}>
        {paletteOptions.map(option => {
          const preview = getTheme(option.key, draft.theme === 'dark' || (draft.theme === 'system' && theme.dark));
          const selected = option.key === draft.palette;
          return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={option.label}
            onPress={() => change('palette', option.key)} style={({ pressed }) => [local.palette, {
              backgroundColor: pressed || selected ? theme.tint : theme.card, borderColor: selected ? theme.primary : theme.line,
            }]}>
            <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {[preview.hero, preview.art, preview.artAccent].map(color => <View key={color} style={[local.swatch, { backgroundColor: color, borderColor: theme.line }]} />)}
            </View>
            <Txt style={{ fontSize: 14, fontFamily: typography.strong }}>{option.label}</Txt>
          </Pressable>;
        })}
      </View>
      <Txt tone="muted">Appearance</Txt>
      <Choices options={[{ key: 'system', label: 'System' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]}
        value={draft.theme} onChange={value => change('theme', value)} />
      <Toggle label="Use reduced motion" value={draft.motion === 'off'} onChange={value => change('motion', value ? 'off' : 'system')} />
    </Card>
    <Section>Home summaries</Section>
    <Card>
      {homeOptions.map(option => <Toggle key={option.key} label={option.label} value={draft.homeSections[option.key]}
        onChange={value => change('homeSections', { ...draft.homeSections, [option.key]: value })} />)}
    </Card>
    <Saved saved={saved} error={error} />
    <Button label="Save personalization" primary tone="rose" icon="checkmark-outline" busy={busy} onPress={() => save({
      theme: draft.theme, palette: draft.palette, displayName: draft.displayName, homeSections: draft.homeSections, motion: draft.motion,
    })} />
  </>;
}

function Routine() {
  const { draft, saved, busy, error, change, save } = usePreferences();
  const [goal, setGoal] = useState(String(draft.waterGoal));
  const [interval, setIntervalMinutes] = useState(String(draft.waterInterval));
  const [grace, setGrace] = useState(String(draft.medicineGrace));
  return <>
    <Section>Daily routines</Section>
    <Card>
      <Txt tone="muted">INR · {deviceZone()}</Txt>
      <Field label="Water goal (ml)" value={goal} onChangeText={setGoal} keyboardType="number-pad" />
      <Toggle label="Water reminders" value={draft.waterAlerts} onChange={value => change('waterAlerts', value)} />
      <Field label="Water interval (minutes)" value={interval} onChangeText={setIntervalMinutes} keyboardType="number-pad" />
      <Field label="Quiet hours start (HH:MM)" value={draft.quietStart} onChangeText={value => change('quietStart', value)} maxLength={5} />
      <Field label="Quiet hours end (HH:MM)" value={draft.quietEnd} onChangeText={value => change('quietEnd', value)} maxLength={5} />
      <Txt tone="muted">Quiet hours apply to water. Equal start and end times pause water reminders all day.</Txt>
      <Field label="Bedtime reminder (HH:MM, optional)" value={draft.bedtime ?? ''} onChangeText={value => change('bedtime', value || null)} maxLength={5} />
      <Field label="Wake reminder (HH:MM, optional)" value={draft.wake ?? ''} onChangeText={value => change('wake', value || null)} maxLength={5} />
      <Field label="Medication overdue grace (minutes)" value={grace} onChangeText={setGrace} keyboardType="number-pad" />
    </Card>
    <Saved saved={saved && Number(goal) === draft.waterGoal && Number(interval) === draft.waterInterval && Number(grace) === draft.medicineGrace}
      error={error} />
    <Button label="Save routine preferences" primary busy={busy} onPress={() => {
      const values = { waterGoal: Number(goal), waterInterval: Number(interval), medicineGrace: Number(grace) };
      change('waterGoal', values.waterGoal);
      change('waterInterval', values.waterInterval);
      change('medicineGrace', values.medicineGrace);
      save({ ...values, quietStart: draft.quietStart, quietEnd: draft.quietEnd, waterAlerts: draft.waterAlerts, bedtime: draft.bedtime, wake: draft.wake });
    }} />
    <Section>Notifications</Section>
    <ReminderSettings />
  </>;
}

function Privacy() {
  const { db, deviceLock, reload } = useRuntime();
  const feedback = useFeedback();
  const { draft, saved, busy, error, change, save } = usePreferences();
  const lockAction = useAction();
  return <>
    <Section>Privacy controls</Section>
    <Card>
      <Toggle label="Discreet Home" detail="Hide your name and personal summaries on Home." value={draft.privateHome}
        onChange={value => change('privateHome', value)} />
      <Toggle label="Generic notifications" detail="Keep task and medication names out of reminder text." value={draft.privateAlerts}
        onChange={value => change('privateAlerts', value)} />
      <Toggle label="Screenshot protection" detail="Block screenshots and obscure the app-switcher preview." value={draft.screenProtection}
        onChange={value => change('screenProtection', value)} />
      <Saved saved={saved} error={error} />
      <Button label="Save privacy preferences" primary busy={busy} onPress={() => save({
        privateHome: draft.privateHome, privateAlerts: draft.privateAlerts, screenProtection: draft.screenProtection,
      })} />
    </Card>
    <Card>
      <Txt style={{ fontFamily: typography.strong }}>App lock</Txt>
      <Txt tone="muted">Use your phone’s passcode or biometrics. App lock also protects screenshots and the app-switcher preview on this device.</Txt>
      <Failure error={lockAction.error} />
      <Button label={deviceLock ? 'Turn off app lock' : 'Set up app lock'} icon={deviceLock ? 'lock-open-outline' : 'lock-closed-outline'}
        disabled={lockAction.busy} onPress={() => void lockAction.run(async () => {
          if (!db || !await authenticate(deviceLock ? 'Turn off app lock' : 'Set up app lock')) return;
          if (!deviceLock) await applyProtection(true);
          try { await writeDeviceLock(db, !deviceLock); }
          catch (error) {
            if (!deviceLock && !draft.screenProtection) await applyProtection(false).catch(() => {});
            throw error;
          }
          await reload();
          if (deviceLock) feedback('safety', 'App lock turned off.');
        })} />
    </Card>
  </>;
}

function Emergency() {
  const { theme } = useRuntime();
  const { draft, saved, busy, error, change, save } = usePreferences();
  return <>
    <Section>Emergency dialing</Section>
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="shield-outline" color={theme.primary} />
        <Txt style={{ flex: 1 }}>Use the emergency number for the country or region you’re in.</Txt>
      </View>
      <Choices options={[{ key: 'india', label: 'India (112)' }, { key: 'custom', label: 'Other region' }]}
        value={draft.emergencyRegion} onChange={value => change('emergencyRegion', value)} />
      {draft.emergencyRegion === 'custom' && <Field label="Local emergency number" value={draft.emergencyNumber}
        keyboardType="number-pad" onChangeText={value => change('emergencyNumber', value)} maxLength={8} />}
      <Saved saved={saved} error={error} />
      <Button label="Save emergency number" primary busy={busy}
        disabled={draft.emergencyRegion === 'custom' && !draft.emergencyNumber.trim()}
        onPress={() => save({ emergencyRegion: draft.emergencyRegion, emergencyNumber: draft.emergencyNumber.trim() })} />
    </Card>
  </>;
}

function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (value: boolean) => void }) {
  const { theme } = useRuntime();
  return <View style={local.toggle}>
    <View style={{ flex: 1 }}><Txt>{label}</Txt>{detail && <Txt tone="muted" style={{ fontSize: 14 }}>{detail}</Txt>}</View>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange}
      trackColor={{ true: theme.primaryFill, false: theme.line }} thumbColor={value ? '#FFFFFF' : theme.card} />
  </View>;
}

function Saved({ saved, error }: { saved: boolean; error: string }) {
  return <><Failure error={error} />{saved && <Txt tone="success">Preferences saved.</Txt>}</>;
}

const local = StyleSheet.create({
  palette: { minHeight: 63, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 7, gap: 3 },
  swatch: { width: 16, height: 16, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
  toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
