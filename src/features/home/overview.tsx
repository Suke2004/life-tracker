import { useRouter } from 'expo-router';
import { Card, Row, Section, State, Txt } from '../../components/ui';
import { inr } from '../../domain/money';
import { dayOf, dayRange, describeTime, duration } from '../../domain/time';
import { useQuery } from '../../hooks/runtime';
import { sleepHistory, waterTotal } from '../../services/health';
import { cashFlow, ledgerBalance } from '../../services/ledger';
import { listDue } from '../../services/occurrences';
import { DueRow } from '../schedule/due-list';
import { useRuntime } from '../../hooks/runtime';
import { WaterProgress } from '../health/log-views';

export function Overview() {
  const router = useRouter();
  const { settings } = useRuntime();
  const query = useQuery(db => db.atomic(async tx => {
    const now = Date.now();
    const [start, end] = dayRange(dayOf(now));
    const balance = await ledgerBalance(tx, now + 1);
    const money = await cashFlow(tx, start, Math.min(end, now + 1));
    const [medication] = await listDue(tx, 'medication', 'upcoming', now, Number.MAX_SAFE_INTEGER, now, 0, 1);
    const tasks = await listDue(tx, 'task', 'upcoming', now, Number.MAX_SAFE_INTEGER, now, 0, 3);
    const overdueDoses = await listDue(tx, 'medication', 'overdue', start, end, now, settings.medicineGrace, 3);
    const overdueTasks = await listDue(tx, 'task', 'overdue', start, end, now, 0, 3);
    const count = await tx.getFirstAsync<{ total: number; unlogged: number }>(`
      SELECT COUNT(*) AS total, COALESCE(SUM(o.status='pending'),0) AS unlogged
      FROM occurrences o JOIN schedule_rules r ON r.id=o.rule_id
      WHERE r.kind='medication' AND o.canceled_by_rule=0 AND o.due_at>=? AND o.due_at<?`, start, end);
    const nextAlert = await tx.getFirstAsync<{ trigger_at: number }>(`
      SELECT trigger_at FROM notification_jobs WHERE sync_state='scheduled' AND desired_state='scheduled' AND trigger_at>?
      ORDER BY trigger_at LIMIT 1`, now);
    return { count, nextAlert, medication, tasks, overdue: [...overdueDoses, ...overdueTasks], balance, expense: money.expense, water: await waterTotal(tx, start, end), sleep: (await sleepHistory(tx, 1))[0] };
  }), String(settings.medicineGrace));
  return <>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      <Card>
        <Txt tone="muted">Combined balance</Txt>
        <Txt style={{ fontSize: 36, lineHeight: 42, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{inr(query.data.balance)}</Txt>
        <Row title="Today’s expenses" value={inr(query.data.expense)} onPress={() => router.navigate({ pathname: '/money', params: { view: 'history' } })} />
      </Card>
      {query.data.overdue.length > 0 && <Card><Section>Needs attention</Section>
        {query.data.overdue.map(item => <DueRow key={item.id} item={item} />)}
      </Card>}
      <Section>Health</Section>
      <Card>
        <Row title="Water today" onPress={() => router.navigate({ pathname: '/health', params: { view: 'water' } })} />
        <WaterProgress total={query.data.water} />
      </Card>
      <Card>
        <Row title="Last sleep" detail={query.data.sleep ? describeTime(query.data.sleep.ended_at) : 'No sleep logged'}
          value={query.data.sleep ? duration(query.data.sleep.ended_at - query.data.sleep.started_at) : undefined}
          onPress={() => router.navigate({ pathname: '/health', params: { view: 'sleep' } })} />
      </Card>
      <Card>
        <Row title="Next medication" onPress={() => router.navigate({ pathname: '/health', params: { view: 'medicine' } })} />
        {query.data.count?.total ? <Txt tone="muted">{query.data.count.unlogged} unlogged of {query.data.count.total} planned today</Txt> : null}
        {query.data.medication ? <DueRow item={query.data.medication} /> : <Txt tone="muted">No upcoming dose in the planning window.</Txt>}
      </Card>
      <Card>
        <Row title="Next local alert" value={query.data.nextAlert ? describeTime(query.data.nextAlert.trigger_at) : undefined}
          detail={query.data.nextAlert ? undefined : 'No future alert scheduled'} onPress={() => router.push('/settings')} />
        <Row title="Upcoming tasks" onPress={() => router.navigate('/schedule')} />
        {query.data.tasks.length ? query.data.tasks.map(item => <DueRow key={item.id} item={item} />) : <Txt tone="muted">No upcoming tasks in the planning window.</Txt>}
      </Card>
    </>}
  </>;
}
