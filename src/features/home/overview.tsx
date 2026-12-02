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
import { Fold } from '../../components/scenes';
import { typography } from '../../theme/theme';

export function Overview() {
  const router = useRouter();
  const { settings } = useRuntime();
  const { health, money, schedule } = settings.homeSections;
  const show = !settings.privateHome && Boolean(health || money || schedule);
  const query = useQuery(db => db.atomic(async tx => {
    if (!show) return null;
    const now = Date.now();
    const [start, end] = dayRange(dayOf(now));
    const balance = money ? await ledgerBalance(tx, now + 1) : 0;
    const expense = money ? (await cashFlow(tx, start, Math.min(end, now + 1))).expense : 0;
    const [medication] = health ? await listDue(tx, 'medication', 'upcoming', now, Number.MAX_SAFE_INTEGER, now, 0, 1) : [];
    const tasks = schedule ? await listDue(tx, 'task', 'upcoming', now, Number.MAX_SAFE_INTEGER, now, 0, 3) : [];
    const overdueDoses = health ? await listDue(tx, 'medication', 'overdue', start, end, now, settings.medicineGrace, 3) : [];
    const overdueTasks = schedule ? await listDue(tx, 'task', 'overdue', start, end, now, 0, 3) : [];
    const count = health ? await tx.getFirstAsync<{ total: number; unlogged: number }>(`
      SELECT COUNT(*) AS total, COALESCE(SUM(o.status='pending'),0) AS unlogged
      FROM occurrences o JOIN schedule_rules r ON r.id=o.rule_id
      WHERE r.kind='medication' AND o.canceled_by_rule=0 AND o.due_at>=? AND o.due_at<?`, start, end) : null;
    const nextAlert = schedule ? await tx.getFirstAsync<{ trigger_at: number }>(`
      SELECT trigger_at FROM notification_jobs WHERE sync_state='scheduled' AND desired_state='scheduled' AND trigger_at>? AND logical_key<>'safety:check-in'
      ORDER BY trigger_at LIMIT 1`, now) : null;
    return { count, nextAlert, medication, tasks, overdue: [...overdueDoses, ...overdueTasks], balance, expense,
      water: health ? await waterTotal(tx, start, end) : 0, sleep: health ? (await sleepHistory(tx, 1))[0] : undefined };
  }), JSON.stringify([show, health, money, schedule, settings.medicineGrace]), { enabled: show });
  if (!show) return null;
  return <>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      {query.data.overdue.length > 0 && <Card tone="rose"><Section>Needs attention</Section>
        {query.data.overdue.map(item => <DueRow key={item.id} item={item} />)}
      </Card>}
      <Section>At a glance</Section>
      {health && <Card tone="blue">
        <Row icon="water-outline" tone="blue" title="Water today" onPress={() => router.navigate({ pathname: '/health', params: { view: 'water' } })} />
        <WaterProgress total={query.data.water} />
      </Card>}
      {money && <Card tone="gold">
        <Txt>Combined balance</Txt>
        <Txt style={{ fontSize: 34, lineHeight: 40, fontFamily: typography.heading, letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{inr(query.data.balance)}</Txt>
        <Row icon="wallet-outline" tone="gold" title="Today’s expenses" value={inr(query.data.expense)} onPress={() => router.navigate({ pathname: '/money', params: { view: 'history' } })} />
      </Card>}
      {health && <Fold label="Sleep and medicine" icon="heart-outline">
        <Row icon="moon-outline" tone="lilac" title="Last sleep" detail={query.data.sleep ? describeTime(query.data.sleep.ended_at) : 'No sleep logged'}
          value={query.data.sleep ? duration(query.data.sleep.ended_at - query.data.sleep.started_at) : undefined}
          onPress={() => router.navigate({ pathname: '/health', params: { view: 'sleep' } })} />
        <Row icon="medical-outline" tone="mint" title="Next medication" onPress={() => router.navigate({ pathname: '/health', params: { view: 'medicine' } })} />
        {query.data.count?.total ? <Txt tone="muted">{query.data.count.unlogged} unlogged of {query.data.count.total} planned today</Txt> : null}
        {query.data.medication ? <DueRow item={query.data.medication} /> : <Txt tone="muted">No upcoming dose in the planning window.</Txt>}
      </Fold>}
      {schedule && <Fold label="Plans and reminders" icon="calendar-outline" hint={query.data.tasks.length ? 'Upcoming tasks' : 'Nothing scheduled yet'}>
        <Row title="Next local alert" value={query.data.nextAlert ? describeTime(query.data.nextAlert.trigger_at) : undefined}
          detail={query.data.nextAlert ? undefined : 'No future alert scheduled'} onPress={() => router.push({ pathname: '/settings', params: { view: 'routine' } })} />
        <Row icon="calendar-outline" tone="lilac" title="Open schedule" onPress={() => router.navigate('/schedule')} />
        {query.data.tasks.map(item => <DueRow key={item.id} item={item} />)}
      </Fold>}
    </>}
  </>;
}
