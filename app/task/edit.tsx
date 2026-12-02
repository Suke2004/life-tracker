import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Choices, Empty, Failure, Field, Screen, State, Txt, useAction } from '../../src/components/ui';
import { DateField } from '../../src/components/date-field';
import { dayOf, timeOf } from '../../src/domain/time';
import { Frequency, ReminderChoice } from '../../src/features/schedule/rule-controls';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { getOccurrence, moveOccurrence } from '../../src/services/occurrences';
import { schedules } from '../../src/services/schedule';
import { priorities, type Due, type Rule, type Task } from '../../src/services/schedule-model';
import { useFeedback } from '../../src/components/feedback';
import { Fold } from '../../src/components/scenes';

export default function TaskRoute() {
  const { id, scope } = useLocalSearchParams<{ id?: string; scope?: string }>();
  const query = useQuery(async db => {
    if (!id) return null;
    const occurrence = await getOccurrence(db, id);
    if (occurrence?.kind !== 'task') return null;
    return { occurrence, rule: await db.getFirstAsync<Rule>('SELECT * FROM schedule_rules WHERE id=?', occurrence.rule_id) };
  }, id);
  if (!id) return <TaskForm />;
  if (query.data?.rule) return <TaskForm key={id + scope} current={{ occurrence: query.data.occurrence, rule: query.data.rule }} single={scope === 'one'} />;
  return <Screen title="Task" modal tone="lilac" art="calendar"><State loading={query.data === undefined} error={query.error} retry={query.retry} />
    {query.data === null && <Empty>This task could not be found.</Empty>}
  </Screen>;
}

function TaskForm({ current, single = false }: { current?: { occurrence: Due; rule: Rule }; single?: boolean }) {
  const router = useRouter();
  const { db, refresh } = useRuntime();
  const feedback = useFeedback();
  const { run, busy, error } = useAction();
  const [initial] = useState(() => current?.occurrence.due_at ?? Date.now() + 3600000);
  const [date, setDate] = useState(dayOf(initial));
  const [time, setTime] = useState(timeOf(initial));
  const [title, setTitle] = useState(current?.occurrence.title ?? '');
  const [description, setDescription] = useState(current?.occurrence.description ?? '');
  const [priority, setPriority] = useState<Task['priority']>(current?.occurrence.priority ?? 'normal');
  const [frequency, setFrequency] = useState<Rule['frequency']>(current?.rule.frequency ?? 'once');
  const [mask, setMask] = useState(current?.rule.weekdays_mask ?? 0);
  const [notify, setNotify] = useState<0 | 1>(current?.rule.notify ?? 1);
  const [lead, setLead] = useState(String(current?.rule.lead_minutes ?? 0));
  return <Screen title={single ? 'Move this task' : current ? 'Edit future tasks' : 'New task'} modal tone="lilac" art="calendar">
    <Card tone="lilac">
      {!single && <Field label="Task title" placeholder="What needs doing?" value={title} onChangeText={setTitle} maxLength={120} />}
      <DateField label="Due" date={date} time={time} onDate={setDate} onTime={setTime} />
      {current && !single && <Txt tone="muted">Changes apply from the selected task onward.</Txt>}
    </Card>
    {!single && <>
      <Fold label="Notes and priority" icon="pencil-outline" active={Boolean(description) || priority !== 'normal'}>
        <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline maxLength={1000} />
        <Txt>Priority</Txt>
        <Choices options={priorities.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))} value={priority} onChange={setPriority} />
      </Fold>
      <Fold label="Repeat and reminders" icon="notifications-outline" active={frequency !== 'once' || notify === 0}
        hint={notify ? 'Reminder enabled' : 'Reminder off'}>
        <Frequency value={frequency} mask={mask} onChange={setFrequency} onMask={setMask} />
        <ReminderChoice value={notify} onChange={setNotify} />
        {notify === 1 && <Field label="Reminder lead time (minutes)" value={lead} onChangeText={setLead} keyboardType="number-pad" />}
      </Fold>
    </>}
    <Failure error={error} />
    <Button label="Save task" primary tone="lilac" icon="checkmark-outline" busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      if (single && current) await moveOccurrence(db, current.occurrence.id, date, time, Date.now());
      else {
        await schedules(db, randomUUID).saveTask({
          title, description: description.trim() || null, priority,
          rule: { frequency, weekdays_mask: frequency === 'weekly' ? mask : 0, start_local_date: date, local_time: time,
            end_local_date: null, lead_minutes: notify ? Number(lead) : 0, notify },
        }, current?.occurrence.id);
      }
      refresh();
      feedback('task', single ? 'Task rescheduled.' : current ? 'Tasks updated.' : 'Task added.',
        { count: single || frequency === 'once' ? 1 : frequency === 'daily' ? 5 : mask.toString(2).replace(/0/g, '').length,
          operation: current ? 'edit' : undefined });
      if (current && !single) router.dismissTo('/schedule');
      else router.back();
    })} />
  </Screen>;
}
