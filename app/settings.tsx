import { useState } from 'react';
import { Button, Card, Choices, Failure, Field, Screen, Section, Txt, useAction } from '../src/components/ui';
import { ReminderSettings } from '../src/features/schedule/reminder-settings';
import { BackupControls } from '../src/features/backup/backup-controls';
import { deviceZone } from '../src/domain/time';
import { useRuntime } from '../src/hooks/runtime';
import { writeSettings, type Settings } from '../src/services/settings';

export default function SettingsRoute() {
  const { db, settings, reload } = useRuntime();
  const [draft, setDraft] = useState(settings);
  const [goal, setGoal] = useState(String(settings.waterGoal));
  const [interval, setIntervalMinutes] = useState(String(settings.waterInterval));
  const [grace, setGrace] = useState(String(settings.medicineGrace));
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();

  function change<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSaved(false);
    setDraft(current => ({ ...current, [key]: value }));
  }

  return <Screen title="Settings" modal>
    <Section>Appearance</Section>
    <Card><Choices options={[{ key: 'system', label: 'System' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]}
      value={draft.theme} onChange={value => change('theme', value)} /></Card>
    <Section>Routine preferences</Section>
    <Card>
      <Txt tone="muted">Currency INR · Device timezone {deviceZone()}</Txt>
      <Field label="Water goal (ml)" value={goal} onChangeText={value => { setGoal(value); setSaved(false); }} keyboardType="number-pad" />
      <Choices options={[{ key: 'on', label: 'Water alerts on' }, { key: 'off', label: 'Pause water alerts' }]}
        value={draft.waterAlerts ? 'on' : 'off'} onChange={value => change('waterAlerts', value === 'on')} />
      <Field label="Water interval (minutes)" value={interval} onChangeText={value => { setIntervalMinutes(value); setSaved(false); }} keyboardType="number-pad" />
      <Field label="Quiet hours start (HH:MM)" value={draft.quietStart} onChangeText={value => change('quietStart', value)} maxLength={5} />
      <Field label="Quiet hours end (HH:MM)" value={draft.quietEnd} onChangeText={value => change('quietEnd', value)} maxLength={5} />
      <Txt tone="muted">Quiet hours apply to water. Equal start and end times pause water alerts all day.</Txt>
      <Field label="Bedtime reminder (HH:MM, optional)" value={draft.bedtime ?? ''} onChangeText={value => change('bedtime', value || null)} maxLength={5} />
      <Field label="Wake reminder (HH:MM, optional)" value={draft.wake ?? ''} onChangeText={value => change('wake', value || null)} maxLength={5} />
      <Field label="Medication overdue grace (minutes)" value={grace} onChangeText={value => { setGrace(value); setSaved(false); }} keyboardType="number-pad" />
      <Choices options={[{ key: 'private', label: 'Generic reminder text' }, { key: 'details', label: 'Include reminder titles' }]}
        value={draft.privateAlerts ? 'private' : 'details'} onChange={value => change('privateAlerts', value === 'private')} />
    </Card>
    <Failure error={error} />
    {saved && <Txt tone="success">Preferences saved.</Txt>}
    <Button label="Save preferences" primary busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      await writeSettings(db, { ...draft, waterGoal: Number(goal), waterInterval: Number(interval), medicineGrace: Number(grace) });
      await reload();
      setSaved(true);
    })} />
    <Section>Notifications</Section>
    <ReminderSettings />
    <BackupControls />
  </Screen>;
}
