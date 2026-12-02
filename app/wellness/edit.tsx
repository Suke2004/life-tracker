import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Choices, confirm, Failure, Field, Screen, Section, State, styles, Txt, useAction } from '../../src/components/ui';
import { dayOf, validDay } from '../../src/domain/time';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { deleteWellness, describeDay, flows, getWellness, moods, saveWellness, symptomLabels, type Wellness, type WellnessInput } from '../../src/services/wellness';
import { useFeedback } from '../../src/components/feedback';
import { Fold } from '../../src/components/scenes';

const levels = [{ key: '1', label: 'Low' }, { key: '2', label: 'Medium' }, { key: '3', label: 'High' }] as const;
const painScale = Array.from({ length: 11 }, (_, value) => ({ key: String(value), label: String(value) }));

export default function WellnessEdit() {
  const { date: requested, focus } = useLocalSearchParams<{ date?: string; focus?: string }>();
  const { settings } = useRuntime();
  const date = typeof requested === 'string' && validDay(requested) && requested <= dayOf() ? requested : dayOf();
  const entry = useQuery(db => getWellness(db, date), date, { enabled: settings.onboarded, refreshOnRevision: false });
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  return <Screen title={focus === 'cycle' ? 'Cycle details' : 'Daily check-in'}
    subtitle={describeDay(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} modal
    tone="rose" art={focus === 'cycle' ? 'calendar' : 'journal'}>
    <State loading={entry.data === undefined} error={entry.error} retry={entry.retry} />
    {entry.data !== undefined && <EntryForm key={date} date={date} existing={entry.data} cycleFirst={focus === 'cycle'} />}
  </Screen>;
}

function EntryForm({ date, existing, cycleFirst }: { date: string; existing: Wellness | null; cycleFirst: boolean }) {
  const router = useRouter();
  const { db, refreshData } = useRuntime();
  const feedback = useFeedback();
  const [id] = useState(() => existing?.id ?? randomUUID());
  const [entry, setEntry] = useState<WellnessInput>(() => existing ?? ({
    local_date: date, mood: null, energy: null, stress: null, flow: null, pain: null, symptoms: [], note: null,
  }));
  const { busy, error, run } = useAction();

  function set<K extends keyof WellnessInput>(key: K, value: WellnessInput[K]) {
    setEntry(item => ({ ...item, [key]: value }));
  }

  function leave() {
    refreshData();
    if (router.canGoBack()) router.back();
    else router.replace('/health');
  }

  const feelings = <Card tone="rose">
    <Section>How are you feeling?</Section>
    <Choices options={moods.map((mood, i) => ({ ...mood, tone: (['blue', 'lilac', 'mint', 'rose', 'gold'] as const)[i] }))}
      value={entry.mood ?? ''} onChange={mood => set('mood', mood && mood !== entry.mood ? mood : null)} />
  </Card>;
  const energy = <Fold label="Energy and stress" icon="pulse-outline" active={entry.energy !== null || entry.stress !== null}>
    <Txt tone="muted">Energy</Txt>
    <Choices options={levels} value={String(entry.energy ?? '')} onChange={level => set('energy', Number(level) === entry.energy ? null : Number(level))} />
    <Txt tone="muted">Stress</Txt>
    <Choices options={levels} value={String(entry.stress ?? '')} onChange={level => set('stress', Number(level) === entry.stress ? null : Number(level))} />
  </Fold>;
  const cycle = <Fold label="Body and cycle" hint="Flow, pain and symptoms" icon="water-outline" initialOpen={cycleFirst}
    active={entry.flow !== null || entry.pain !== null || entry.symptoms.length > 0}>
    <Txt tone="muted">Menstrual flow</Txt>
    <Choices options={flows} value={entry.flow ?? ''} onChange={flow => set('flow', flow && flow !== entry.flow ? flow : null)} />
    <Txt tone="muted">Pain (0 is none, 10 is severe)</Txt>
    <Choices options={painScale} value={String(entry.pain ?? '')} onChange={level => set('pain', Number(level) === entry.pain ? null : Number(level))} />
    <Txt tone="muted">Symptoms</Txt>
    <View style={styles.wrap}>
      {(Object.keys(symptomLabels) as Array<keyof typeof symptomLabels>).map(symptom => <Button key={symptom}
        label={symptomLabels[symptom]} selected={entry.symptoms.includes(symptom)} onPress={() => set('symptoms', entry.symptoms.includes(symptom)
          ? entry.symptoms.filter(value => value !== symptom) : [...entry.symptoms, symptom])} />)}
    </View>
  </Fold>;

  return <>
    {cycleFirst ? <>{cycle}{feelings}{energy}</> : <>{feelings}{energy}{cycle}</>}
    <Fold label="Private note" icon="pencil-outline" active={Boolean(entry.note)}>
      <Field label="Private note (optional)" placeholder="Anything you want to remember" value={entry.note ?? ''}
        onChangeText={note => set('note', note)} multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
    </Fold>
    <Failure error={error} />
    <Button label="Save check-in" primary tone="rose" icon="checkmark-outline" busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      await saveWellness(db, id, { ...entry, note: entry.note?.trim() || null }, Date.now(), Boolean(existing));
      feedback(cycleFirst ? 'cycle' : 'journal', cycleFirst ? 'Cycle details saved.' : existing ? 'Check-in updated.' : 'Check-in saved.',
        { count: 1 + entry.symptoms.length, operation: existing ? 'edit' : undefined });
      leave();
    })} />
    {existing && <Button label="Delete check-in" danger disabled={busy} onPress={() => confirm('Delete check-in?',
      'This will remove the entry for this date.', () => void run(async () => {
        if (!db) return;
        await deleteWellness(db, id);
        feedback(cycleFirst ? 'cycle' : 'journal', 'Check-in deleted.', { operation: 'delete' });
        leave();
      }), 'Delete', true)} />}
  </>;
}
