import { useState } from 'react';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { View } from 'react-native';
import { Button, Card, Empty, Failure, Row, Section, State, styles, Txt, useAction } from '../../components/ui';
import { addDays, dayOf, dayRange, describeTime, deviceZone, duration } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { periodHistory, saveWater, sevenSleepDays, sleepAverage, sleepHistory, waterHistory, waterTotal } from '../../services/health';

export function WaterButtons() {
  const { db, refresh } = useRuntime();
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [last, setLast] = useState<number>();
  return <>
    <View style={styles.wrap}>
      {[150, 250, 500].map(volume => <Button key={volume} label={volume + ' ml'} disabled={busy} onPress={() => void run(async () => {
        if (!db) return;
        const now = Date.now();
        await saveWater(db, randomUUID(), { volume_ml: volume, occurred_at: now }, now);
        setLast(volume);
        refresh();
      })} />)}
      <Button label="Custom" onPress={() => router.push({ pathname: '/log/edit', params: { type: 'water' } })} />
    </View>
    {last !== undefined && <Txt tone="success">{last} ml saved.</Txt>}
    <Failure error={error} />
  </>;
}

export function WaterProgress({ total }: { total: number }) {
  const { settings, theme } = useRuntime();
  const progress = Math.round(total / settings.waterGoal * 100);
  return <>
    <Txt style={{ fontSize: 29, lineHeight: 36, fontWeight: '600' }}>{total.toLocaleString('en-IN')} ml</Txt>
    <View accessibilityRole="progressbar" accessibilityLabel="Daily water goal"
      accessibilityValue={{ text: progress + '% of ' + settings.waterGoal + ' ml' }}
      style={{ backgroundColor: theme.tint, height: 8, borderRadius: 999 }}>
      <View style={{ backgroundColor: theme.primaryFill, height: 8, width: `${Math.min(progress, 100)}%`, borderRadius: 999 }} />
    </View>
    <Txt tone="muted">{progress}% of your {settings.waterGoal.toLocaleString('en-IN')} ml goal</Txt>
  </>;
}

export function WaterView() {
  const router = useRouter();
  const [limit, setLimit] = useState(30);
  const query = useQuery(async db => ({ total: await waterTotal(db, ...dayRange(dayOf())), history: await waterHistory(db, limit) }), String(limit));
  return <>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      <Card><WaterProgress total={query.data.total} /><WaterButtons /></Card>
      <Section>Water history</Section>
      {query.data.history.length ? <Card>
        {query.data.history.map(item => <Row key={item.id} title={item.volume_ml + ' ml'} detail={describeTime(item.occurred_at)}
          onPress={() => router.push({ pathname: '/log/edit', params: { type: 'water', id: item.id } })} />)}
        {query.data.history.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 30)} />}
      </Card> : <Empty>No water logged. Use a preset or enter a custom amount.</Empty>}
    </>}
  </>;
}

export function SleepView() {
  const router = useRouter();
  const [limit, setLimit] = useState(21);
  const today = dayOf();
  const query = useQuery(async db => ({ history: await sleepHistory(db, limit), days: await sevenSleepDays(db, dayOf(), deviceZone()) }), String(limit));
  const average = query.data ? sleepAverage(query.data.days) : null;
  return <>
    <Button label="Log sleep" primary onPress={() => router.push({ pathname: '/log/edit', params: { type: 'sleep' } })} />
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      <Card>
        <Section>Last seven wake dates</Section>
        <Txt>{average === null ? 'No sleep logged this week.' : duration(average) + ' average across ' + query.data.days.size + ' logged days'}</Txt>
        {Array.from({ length: 7 }, (_, offset) => addDays(today, -offset)).map(day => {
          const value = query.data?.days.get(day);
          return <Row key={day} title={day} value={value === undefined ? 'No log' : duration(value)} />;
        })}
      </Card>
      <Section>Sleep history</Section>
      {query.data.history.length ? <Card>
        {query.data.history.map(item => <Row key={item.id} title={duration(item.ended_at - item.started_at)} detail={describeTime(item.started_at) + ' → ' + describeTime(item.ended_at)}
          onPress={() => router.push({ pathname: '/log/edit', params: { type: 'sleep', id: item.id } })} />)}
        {query.data.history.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 21)} />}
      </Card> : <Empty>Log your first bedtime and wake time to see your history.</Empty>}
    </>}
  </>;
}

export function PeriodView() {
  const router = useRouter();
  const [limit, setLimit] = useState(24);
  const query = useQuery(db => periodHistory(db, limit), String(limit));
  return <>
    <Button label="Log period" primary onPress={() => router.push({ pathname: '/log/edit', params: { type: 'period' } })} />
    <Section>Period history</Section>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && (query.data.length ? <Card>
      {query.data.map(item => <Row key={item.id} title={item.start_date + (item.end_date ? ' to ' + item.end_date : ' · In progress')}
        detail={item.note ?? undefined} onPress={() => router.push({ pathname: '/log/edit', params: { type: 'period', id: item.id } })} />)}
      {query.data.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 24)} />}
    </Card> : <Empty>No periods logged. Add a start date to begin.</Empty>)}
  </>;
}
