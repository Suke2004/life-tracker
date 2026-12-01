import { useRouter } from 'expo-router';
import { Card, Row, Section, State, Txt } from '../../components/ui';
import { inr } from '../../domain/money';
import { dayOf, dayRange, describeTime, duration } from '../../domain/time';
import { useQuery } from '../../hooks/runtime';
import { sleepHistory, waterTotal } from '../../services/health';
import { cashFlow, ledgerBalance } from '../../services/ledger';
import { WaterProgress } from '../health/log-views';

export function Overview() {
  const router = useRouter();
  const query = useQuery(db => db.atomic(async tx => {
    const now = Date.now();
    const [start, end] = dayRange(dayOf(now));
    const balance = await ledgerBalance(tx, now + 1);
    const money = await cashFlow(tx, start, Math.min(end, now + 1));
    return { balance, expense: money.expense, water: await waterTotal(tx, start, end), sleep: (await sleepHistory(tx, 1))[0] };
  }));
  return <>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      <Card>
        <Txt tone="muted">Combined balance</Txt>
        <Txt style={{ fontSize: 36, lineHeight: 42, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] }}>{inr(query.data.balance)}</Txt>
        <Row title="Today’s expenses" value={inr(query.data.expense)} onPress={() => router.navigate({ pathname: '/money', params: { view: 'history' } })} />
      </Card>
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
    </>}
  </>;
}
