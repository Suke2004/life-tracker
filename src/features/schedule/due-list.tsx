import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Choices, Empty, Row, State, Txt } from '../../components/ui';
import { addDays, dayOf, dayRange, describeTime } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { displayStatus, listDue } from '../../services/occurrences';
import type { Due, Rule } from '../../services/schedule-model';
import { SectionSwap } from '../../components/scenes';

export const dueViews = [{ key: 'today', label: 'Today' }, { key: 'upcoming', label: 'Upcoming' },
  { key: 'overdue', label: 'Overdue' }, { key: 'history', label: 'History' }] as const;
export type DueView = typeof dueViews[number]['key'];

export function DueRow({ item }: { item: Due }) {
  const { settings } = useRuntime();
  const router = useRouter();
  const status = displayStatus(item, Date.now(), settings.medicineGrace);
  return <Row title={item.title} icon={item.kind === 'medication' ? 'medical-outline' : 'calendar-outline'}
    tone={status === 'overdue' ? 'rose' : item.kind === 'medication' ? 'mint' : 'lilac'}
    detail={[describeTime(item.due_at), item.dose_text ?? (item.priority === 'high' ? 'High priority' : null)].filter(Boolean).join(' · ')}
    value={status[0].toUpperCase() + status.slice(1)}
    onPress={() => router.push({ pathname: '/occurrence/[id]', params: { id: item.id } })} />;
}

export function DueList({ kind, initial = 'today' }: { kind: Rule['kind']; initial?: DueView }) {
  const { settings, reminders, reminderError } = useRuntime();
  const router = useRouter();
  const [filter, setFilter] = useState(initial);
  const [limit, setLimit] = useState(25);
  const query = useQuery(db => {
    const now = Date.now();
    const today = dayOf(now);
    const [start, end] = dayRange(today);
    return listDue(db, kind, filter, filter === 'upcoming' ? end : start, filter === 'upcoming'
      ? kind === 'task' ? Number.MAX_SAFE_INTEGER : dayRange(addDays(today, 13))[1]
      : end,
      now, kind === 'medication' ? settings.medicineGrace : 0, limit);
  }, JSON.stringify([kind, filter, limit, settings.medicineGrace]));
  return <>
        {reminders && !reminders.allowed && <Txt tone="muted">Notifications are off. Due items are still available here.</Txt>}
    {(reminderError || Boolean(reminders?.errors) || reminders?.blocked?.has(kind === 'medication' ? 'medication' : 'schedule')) &&
      <Button label="Review reminder settings" onPress={() => router.push('/settings')} />}
    <Choices options={dueViews.map(item => ({ ...item, tone: item.key === 'overdue' ? 'rose' : kind === 'medication' ? 'mint' : 'lilac' }))}
      value={filter} onChange={key => { setFilter(key); setLimit(25); }} />
    <SectionSwap selection={filter}>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && (query.data.length ? <Card>
      {query.data.map(item => <DueRow key={item.id} item={item} />)}
      {query.data.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 25)} />}
    </Card> : <Empty>No {filter === 'history' ? 'resolved' : filter === 'today' ? 'items due today' : filter + ' items'}{filter === 'today' ? '.' : filter === 'history' ? ' items yet.' : '.'}</Empty>)}
    </SectionSwap>
  </>;
}
