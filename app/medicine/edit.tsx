import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Choices, confirm, Empty, Failure, Field, Screen, State, Txt, useAction } from '../../src/components/ui';
import { DateField } from '../../src/components/date-field';
import { dayOf } from '../../src/domain/time';
import { ReminderChoice, Weekdays } from '../../src/features/schedule/rule-controls';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { getMedicine, ownerRules, schedules } from '../../src/services/schedule';
import type { Medicine, Rule } from '../../src/services/schedule-model';
import { useFeedback } from '../../src/components/feedback';
import { Fold } from '../../src/components/scenes';

export default function MedicineRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const query = useQuery(async db => id ? { medicine: await getMedicine(db, id), rules: await ownerRules(db, 'medication', id) } : null, id);
  if (!id) return <MedicineForm rules={[]} />;
  if (query.data?.medicine) return <MedicineForm key={id} medicine={query.data.medicine} rules={query.data.rules} />;
  return <Screen title="Medication" modal tone="mint" art="pill"><State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <Empty>This medication could not be found.</Empty>}
  </Screen>;
}

function MedicineForm({ medicine, rules }: { medicine?: Medicine; rules: Rule[] }) {
  const { db, refresh } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const first = rules[0];
  const [name, setName] = useState(medicine?.name ?? '');
  const [dose, setDose] = useState(medicine?.dose_text ?? '');
  const [notes, setNotes] = useState(medicine?.instructions ?? '');
  const [start, setStart] = useState(first?.start_local_date ?? dayOf());
  const [end, setEnd] = useState(first?.end_local_date ?? dayOf());
  const [hasEnd, setHasEnd] = useState(Boolean(first?.end_local_date));
  const [times, setTimes] = useState(() => rules.length ? rules.map((rule, index) => ({ id: index, time: rule.local_time })) : [{ id: 0, time: '08:00' }]);
  const [nextId, setNextId] = useState(times.length);
  const [selectedDays, setSelectedDays] = useState(first?.frequency === 'weekly');
  const [mask, setMask] = useState(first?.weekdays_mask || 0);
  const [notify, setNotify] = useState<0 | 1>(first?.notify ?? 1);
  const { run, busy, error } = useAction();

  return <Screen title={medicine ? 'Edit medication' : 'New medication'} modal tone="mint" art="pill">
    <Card tone="mint">
      <Field label="Medication name" value={name} onChangeText={setName} maxLength={120} />
      <Field label="Dose as written in your instructions" value={dose} onChangeText={setDose} maxLength={120} />
    </Card>
    <Card>
      <Txt>Dose times</Txt>
      {times.map((row, index) => <Field key={row.id} label={'Dose ' + (index + 1) + ' time (HH:MM)'} value={row.time}
        onChangeText={time => setTimes(current => current.map(item => item.id === row.id ? { ...item, time } : item))} maxLength={5} />)}
      <Button label="Add dose time" disabled={times.length >= 12} onPress={() => {
        setTimes([...times, { id: nextId, time: '' }]);
        setNextId(nextId + 1);
      }} />
      {times.length > 1 && <Button label="Remove last time" onPress={() => setTimes(times.slice(0, -1))} />}
    </Card>
    <Fold label="Schedule and reminders" hint={selectedDays ? 'Selected days' : 'Every day'} icon="calendar-outline" active={selectedDays || hasEnd || notify === 0}>
      <Choices options={[{ key: 'daily', label: 'Every day' }, { key: 'weekly', label: 'Selected days' }]} value={selectedDays ? 'weekly' : 'daily'} onChange={key => setSelectedDays(key === 'weekly')} />
      {selectedDays && <Weekdays mask={mask} onChange={setMask} />}
      <DateField label="Start" date={start} onDate={setStart} />
      <Choices options={[{ key: 'open', label: 'No end date' }, { key: 'ends', label: 'Set end date' }]} value={hasEnd ? 'ends' : 'open'} onChange={key => setHasEnd(key === 'ends')} />
      {hasEnd && <DateField label="End" date={end} onDate={setEnd} />}
      <ReminderChoice value={notify} onChange={setNotify} />
    </Fold>
    <Fold label="Instructions" icon="pencil-outline" active={Boolean(notes)}>
      <Field label="Instructions (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} />
    </Fold>
    <Failure error={error} />
    <Button label="Save medication" primary tone="mint" icon="checkmark-outline" busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      if (selectedDays && !mask) throw new Error('Select at least one weekday.');
      await schedules(db, randomUUID).saveMedicine({
        name, dose_text: dose, instructions: notes.trim() || null, times: times.map(item => item.time),
        start, end: hasEnd ? end : null, days: selectedDays ? mask : 0, notify,
      }, medicine?.id);
      refresh();
      feedback('medicine', medicine ? 'Medication updated.' : 'Medication added.', { count: times.length, operation: medicine ? 'edit' : undefined });
      router.back();
    })} />
    {medicine?.active === 1 && <Button label="Disable medication" disabled={busy} onPress={() => confirm(
      'Disable medication?', 'Upcoming doses and reminders will be canceled. Earlier history remains available.',
      () => void run(async () => {
        if (!db) return;
        await schedules(db, randomUUID).disableMedicine(medicine.id);
        refresh();
        feedback('medicine', 'Medication paused.', { count: times.length, operation: 'pause' });
        router.back();
      }), 'Disable')} />}
  </Screen>;
}
