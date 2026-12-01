import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Card, confirm, Empty, Failure, Screen, State, Txt, useAction } from '../../src/components/ui';
import { describeTime } from '../../src/domain/time';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { displayStatus, getOccurrence, setStatus, snooze } from '../../src/services/occurrences';

export default function OccurrenceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { db, settings, refresh } = useRuntime();
  const query = useQuery(connection => getOccurrence(connection, id), id);
  const { run, busy, error } = useAction();
  const [saved, setSaved] = useState('');
  useEffect(() => { setSaved(''); }, [id]);
  const item = query.data;
  if (!item) return <Screen title="Scheduled item" modal><State loading={item === undefined} error={query.error} retry={query.retry} />
    {item === null && <Empty>This occurrence is unavailable. Open Health or Schedule for the current list.</Empty>}
  </Screen>;
  const medicine = item.kind === 'medication';
  function update(status: 'taken' | 'skipped' | 'completed' | 'canceled') {
    confirm('Mark as ' + status + '?', 'This updates only the selected occurrence.', () => void run(async () => {
      if (!db) return;
      await setStatus(db, id, status, Date.now());
      setSaved('Status saved.');
      refresh();
    }));
  }
  return <Screen title={item.title} subtitle={medicine ? 'Medication dose' : 'Task occurrence'} modal>
    <Card>
      <Txt>{describeTime(item.due_at)} · {displayStatus(item, Date.now(), settings.medicineGrace)}</Txt>
      {item.dose_text && <Txt>{item.dose_text}</Txt>}
      {item.instructions && <Txt tone="muted">{item.instructions}</Txt>}
      {item.description && <Txt tone="muted">{item.description}</Txt>}
      {item.actual_at !== null && <Txt>Recorded {describeTime(item.actual_at)}</Txt>}
      {item.snooze_until !== null && <Txt>Reminder snoozed until {describeTime(item.snooze_until)}</Txt>}
    </Card>
    {item.status === 'pending' && <>
      <Button label={medicine ? 'Mark taken' : 'Mark complete'} primary disabled={busy} onPress={() => update(medicine ? 'taken' : 'completed')} />
      <Button label={medicine ? 'Skip dose' : 'Cancel occurrence'} disabled={busy} onPress={() => update(medicine ? 'skipped' : 'canceled')} />
      {item.notify === 1 && (!medicine || item.rule_enabled === 1) && [10, 30].map(minutes => <Button key={minutes} label={'Snooze ' + minutes + ' min'} disabled={busy} onPress={() => void run(async () => {
        if (!db) return;
        await snooze(db, id, minutes, Date.now());
        setSaved('Snooze saved.');
        refresh();
      })} />)}
      {!medicine && <>
        <Button label="Reschedule this occurrence" disabled={busy} onPress={() => router.push({ pathname: '/task/edit', params: { id, scope: 'one' } })} />
        <Button label="Edit this and future occurrences" disabled={busy} onPress={() => router.push({ pathname: '/task/edit', params: { id, scope: 'future' } })} />
      </>}
    </>}
    <Failure error={error} />
    {saved && <Txt tone="success">{saved}</Txt>}
  </Screen>;
}
