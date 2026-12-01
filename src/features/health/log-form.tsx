import { useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Button, Card, Choices, confirm, Failure, Field, Screen, useAction } from '../../components/ui';
import { DateField } from '../../components/date-field';
import { dayOf, parseLocal, timeOf } from '../../domain/time';
import { useRuntime } from '../../hooks/runtime';
import { deleteLog, savePeriod, saveSleep, saveWater, type Period, type Sleep, type Water } from '../../services/health';

type Props = { kind: 'water'; entry?: Water } | { kind: 'sleep'; entry?: Sleep } | { kind: 'period'; entry?: Period };

export function LogForm(props: Props) {
  const { db, refresh } = useRuntime();
  const router = useRouter();
  const [now] = useState(Date.now);
  const [id] = useState(() => props.entry?.id ?? randomUUID());
  const [start] = useState(() => props.kind === 'water' ? props.entry?.occurred_at ?? now : props.kind === 'sleep' ? props.entry?.started_at ?? now - 8 * 3600000 : now);
  const [end] = useState(() => props.kind === 'sleep' ? props.entry?.ended_at ?? now : now);
  const [date, setDate] = useState(props.kind === 'period' ? props.entry?.start_date ?? dayOf(now) : dayOf(start));
  const [endDate, setEndDate] = useState(props.kind === 'period' ? props.entry?.end_date ?? dayOf(now) : dayOf(end));
  const [open, setOpen] = useState(props.kind === 'period' && !props.entry?.end_date);
  const [fromTime, setFromTime] = useState(timeOf(start));
  const [toTime, setToTime] = useState(timeOf(end));
  const [volume, setVolume] = useState(props.kind === 'water' && props.entry ? String(props.entry.volume_ml) : '');
  const [note, setNote] = useState(props.kind !== 'water' ? props.entry?.note ?? '' : '');
  const { run, busy, error } = useAction();
  const title = props.kind === 'water' ? 'water' : props.kind === 'sleep' ? 'sleep' : 'period';

  function save() {
    void run(async () => {
      if (!db) return;
      const timestamp = Date.now();
      const editing = !!props.entry;
      const started = () => date === dayOf(start) && fromTime === timeOf(start) ? start : parseLocal(date, fromTime);
      const ended = () => endDate === dayOf(end) && toTime === timeOf(end) ? end : parseLocal(endDate, toTime);
      if (props.kind === 'water') await saveWater(db, id, { volume_ml: Number(volume), occurred_at: started() }, timestamp, editing);
      if (props.kind === 'sleep') await saveSleep(db, id, { started_at: started(), ended_at: ended(), note: note.trim() || null }, timestamp, editing);
      if (props.kind === 'period') await savePeriod(db, id, { start_date: date, end_date: open ? null : endDate, note: note.trim() || null }, timestamp, editing);
      refresh();
      router.back();
    });
  }

  return <Screen title={(props.entry ? 'Edit ' : 'Log ') + title} modal>
    <Card>
      {props.kind === 'water' && <Field label="Volume (ml)" value={volume} onChangeText={setVolume} keyboardType="number-pad" autoFocus={!props.entry} />}
      {props.kind === 'period' ? <>
        <DateField label="Start" date={date} onDate={setDate} max={new Date()} />
        <Choices options={[{ key: 'open', label: 'In progress' }, { key: 'ended', label: 'Ended' }]} value={open ? 'open' : 'ended'} onChange={value => setOpen(value === 'open')} />
        {!open && <DateField label="End" date={endDate} onDate={setEndDate} max={new Date()} />}
      </> : <DateField label={props.kind === 'sleep' ? 'Bedtime' : 'Logged'} date={date} time={fromTime} onDate={setDate} onTime={setFromTime} max={new Date()} />}
      {props.kind === 'sleep' && <DateField label="Wake" date={endDate} time={toTime} onDate={setEndDate} onTime={setToTime} max={new Date()} />}
      {props.kind !== 'water' && <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} />}
    </Card>
    <Failure error={error} />
    <Button label={'Save ' + title} primary busy={busy} onPress={save} />
    {props.entry && <Button label="Delete entry" danger disabled={busy} onPress={() => confirm('Delete entry?', 'This removes it from your history.',
      () => void run(async () => {
        if (!db) return;
        await deleteLog(db, props.kind, id);
        refresh();
        router.back();
      }), 'Delete', true)} />}
  </Screen>;
}
