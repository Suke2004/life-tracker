import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Card, confirm, Empty, Failure, Screen, State, Txt, useAction } from '../../src/components/ui';
import { describeTime } from '../../src/domain/time';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { displayStatus, getOccurrence, setStatus, snooze } from '../../src/services/occurrences';
import { useFeedback } from '../../src/components/feedback';
import { Fold } from '../../src/components/scenes';

export default function OccurrenceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { db, settings, refresh } = useRuntime();
  const feedback = useFeedback();
  const query = useQuery(connection => getOccurrence(connection, id), id);
  const { run, busy, error } = useAction();
  const [saved, setSaved] = useState('');
  useEffect(() => { setSaved(''); }, [id]);
  const item = query.data;
  if (!item) return <Screen title="Scheduled item" modal tone="lilac" art="clock"><State loading={item === undefined} error={query.error} retry={query.retry} />
    {item === null && <Empty>This occurrence is unavailable. Open Health or Schedule for the current list.</Empty>}
  </Screen>;
  const medicine = item.kind === 'medication';
  function update(status: 'taken' | 'skipped' | 'completed' | 'canceled') {
    confirm('Mark as ' + status + '?', 'This updates only the selected occurrence.', () => void run(async () => {
      if (!db) return;
      await setStatus(db, id, status, Date.now());
      const label = status === 'taken' ? 'Dose marked taken.' : status === 'completed' ? 'Task complete.'
        : status === 'skipped' ? 'Dose skipped.' : 'Task canceled.';
      setSaved(label);
      feedback(medicine ? 'medicine' : status === 'completed' ? 'done' : 'task', label,
        { operation: status === 'taken' || status === 'completed' ? 'complete' : status === 'skipped' ? 'pause' : 'delete' });
      refresh();
    }));
  }
  return <Screen title={item.title} subtitle={medicine ? 'Medication dose' : 'Scheduled task'} modal tone={medicine ? 'mint' : 'lilac'} art={medicine ? 'pill' : 'clock'}>
    <Card tone={medicine ? 'mint' : 'lilac'}>
      <Txt>{describeTime(item.due_at)} · {displayStatus(item, Date.now(), settings.medicineGrace)}</Txt>
      {item.dose_text && <Txt>{item.dose_text}</Txt>}
      {item.instructions && <Txt tone="muted">{item.instructions}</Txt>}
      {item.description && <Txt tone="muted">{item.description}</Txt>}
      {item.actual_at !== null && <Txt>Recorded {describeTime(item.actual_at)}</Txt>}
      {item.snooze_until !== null && <Txt>Reminder snoozed until {describeTime(item.snooze_until)}</Txt>}
    </Card>
    {item.status === 'pending' && <>
      <Button label={medicine ? 'Mark taken' : 'Mark complete'} primary tone={medicine ? 'mint' : 'lilac'} icon="checkmark-outline"
        disabled={busy} onPress={() => update(medicine ? 'taken' : 'completed')} />
      <Fold label="More options" icon="time-outline">
      <Button label={medicine ? 'Skip dose' : 'Cancel occurrence'} disabled={busy} onPress={() => update(medicine ? 'skipped' : 'canceled')} />
      {item.notify === 1 && (!medicine || item.rule_enabled === 1) && [10, 30].map(minutes => <Button key={minutes} label={'Snooze ' + minutes + ' min'} disabled={busy} onPress={() => void run(async () => {
        if (!db) return;
        await snooze(db, id, minutes, Date.now());
        setSaved('Snooze saved.');
        feedback('reminder', 'Snoozed for ' + minutes + ' minutes.', { count: minutes / 10 });
        refresh();
      })} />)}
      {!medicine && <>
        <Button label="Reschedule this occurrence" disabled={busy} onPress={() => router.push({ pathname: '/task/edit', params: { id, scope: 'one' } })} />
        <Button label="Edit this and future occurrences" disabled={busy} onPress={() => router.push({ pathname: '/task/edit', params: { id, scope: 'future' } })} />
      </>}
      </Fold>
    </>}
    <Failure error={error} />
    {saved && <Txt tone="success">{saved}</Txt>}
  </Screen>;
}
