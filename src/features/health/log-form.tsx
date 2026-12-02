import { useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Button, Card, Choices, confirm, Failure, Field, Screen, useAction } from '../../components/ui';
import { DateField } from '../../components/date-field';
import { dayOf, parseLocal, timeOf } from '../../domain/time';
import { useRuntime } from '../../hooks/runtime';
import { deleteLog, savePeriod, saveSleep, saveWater, type Period, type Sleep, type Water } from '../../services/health';
import { useFeedback } from '../../components/feedback';
import { Fold } from '../../components/scenes';
import { daysBetween } from '../../services/wellness';

const logAppearance = {
  water: ['blue', 'water', 'water'], sleep: ['lilac', 'moon', 'sleep'], period: ['rose', 'calendar', 'cycle'],
} as const;

type Props = { kind: 'water'; entry?: Water } | { kind: 'sleep'; entry?: Sleep } | { kind: 'period'; entry?: Period; finish?: boolean };

export function LogForm(props: Props) {
  const { db, refresh } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const [now] = useState(Date.now);
  const [id] = useState(() => props.entry?.id ?? randomUUID());
  const [start] = useState(() => props.kind === 'water' ? props.entry?.occurred_at ?? now : props.kind === 'sleep' ? props.entry?.started_at ?? now - 8 * 3600000 : now);
  const [end] = useState(() => props.kind === 'sleep' ? props.entry?.ended_at ?? now : now);
  const [date, setDate] = useState(props.kind === 'period' ? props.entry?.start_date ?? dayOf(now) : dayOf(start));
  const [endDate, setEndDate] = useState(props.kind === 'period' ? props.entry?.end_date ?? dayOf(now) : dayOf(end));
  const [open, setOpen] = useState(props.kind === 'period' && !props.finish && !props.entry?.end_date);
  const [fromTime, setFromTime] = useState(timeOf(start));
  const [toTime, setToTime] = useState(timeOf(end));
  const [volume, setVolume] = useState(props.kind === 'water' && props.entry ? String(props.entry.volume_ml) : '');
  const [note, setNote] = useState(props.kind !== 'water' ? props.entry?.note ?? '' : '');
  const { run, busy, error } = useAction();
  const title = props.kind === 'water' ? 'water' : props.kind === 'sleep' ? 'sleep' : 'period';
  const [tone, art, cue] = logAppearance[props.kind];

  function save() {
    void run(async () => {
      if (!db) return;
      const timestamp = Date.now();
      const editing = !!props.entry;
      const started = () => date === dayOf(start) && fromTime === timeOf(start) ? start : parseLocal(date, fromTime);
      const ended = () => endDate === dayOf(end) && toTime === timeOf(end) ? end : parseLocal(endDate, toTime);
      let count = 1;
      if (props.kind === 'water') {
        await saveWater(db, id, { volume_ml: Number(volume), occurred_at: started() }, timestamp, editing);
        count = Math.ceil(Number(volume) / 200);
      } else if (props.kind === 'sleep') {
        const bed = started();
        const wake = ended();
        await saveSleep(db, id, { started_at: bed, ended_at: wake, note: note.trim() || null }, timestamp, editing);
        count = Math.ceil((wake - bed) / (2 * 3600000));
      } else {
        await savePeriod(db, id, { start_date: date, end_date: open ? null : endDate, note: note.trim() || null }, timestamp, editing);
        count = open ? 1 : daysBetween(date, endDate) + 1;
      }
      refresh();
      const finishing = props.kind === 'period' && editing && !open && !props.entry?.end_date;
      feedback(cue, finishing ? 'Period end saved.' : title[0].toUpperCase() + title.slice(1) + (editing ? ' log updated.' : ' logged.'),
        { count, operation: finishing ? 'complete' : editing ? 'edit' : undefined });
      router.back();
    });
  }

  return <Screen title={props.kind === 'period' && props.finish ? 'Log period end' : (props.entry ? 'Edit ' : 'Log ') + title} modal tone={tone} art={art}>
    <Card tone={tone}>
      {props.kind === 'water' && <Field label="Volume (ml)" value={volume} onChangeText={setVolume} keyboardType="number-pad" placeholder="e.g. 250" />}
      {props.kind === 'period' ? <>
        <DateField label="Start" date={date} onDate={setDate} max={new Date()} />
        <Choices options={[{ key: 'open', label: 'In progress' }, { key: 'ended', label: 'Ended' }]} value={open ? 'open' : 'ended'} onChange={value => setOpen(value === 'open')} />
        {!open && <DateField label="End" date={endDate} onDate={setEndDate} max={new Date()} />}
      </> : <DateField label={props.kind === 'sleep' ? 'Bedtime' : 'Logged'} date={date} time={fromTime} onDate={setDate} onTime={setFromTime} max={new Date()} />}
      {props.kind === 'sleep' && <DateField label="Wake" date={endDate} time={toTime} onDate={setEndDate} onTime={setToTime} max={new Date()} />}
    </Card>
    {props.kind !== 'water' && <Fold label="Add a note" icon="pencil-outline" active={Boolean(note)}>
      <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} />
    </Fold>}
    <Failure error={error} />
    <Button label={'Save ' + title} primary tone={tone} icon="checkmark-outline" busy={busy} onPress={save} />
    {props.entry && <Button label="Delete entry" danger disabled={busy} onPress={() => confirm('Delete entry?', 'This removes it from your history.',
      () => void run(async () => {
        if (!db) return;
        await deleteLog(db, props.kind, id);
        refresh();
        feedback(cue, 'Log deleted.', { operation: 'delete' });
        router.back();
      }), 'Delete', true)} />}
  </Screen>;
}
