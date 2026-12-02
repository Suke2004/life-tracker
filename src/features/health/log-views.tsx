import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Animated, View } from 'react-native';
import { Button, Card, Empty, Failure, Row, Section, State, styles, Txt, useAction } from '../../components/ui';
import { addDays, dayOf, dayRange, describeTime, deviceZone, duration } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { periodHistory, saveWater, sevenSleepDays, sleepAverage, sleepHistory, waterHistory, waterTotal } from '../../services/health';
import { daysBetween, describeDay } from '../../services/wellness';
import { CycleCalendar } from './cycle-calendar';
import { CycleForecast } from './cycle-forecast';
import { readCycleEstimate } from '../../services/cycle-estimate';
import { useFeedback } from '../../components/feedback';

export function WaterButtons() {
  const { db, refresh } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [last, setLast] = useState<number>();
  return <>
    <View style={styles.wrap}>
      {[150, 250, 500].map(volume => <Button key={volume} label={volume + ' ml'} tone="blue" icon="water-outline" disabled={busy} onPress={() => void run(async () => {
        if (!db) return;
        const now = Date.now();
        await saveWater(db, randomUUID(), { volume_ml: volume, occurred_at: now }, now);
        setLast(volume);
        refresh();
        feedback('water', volume + ' ml of water logged.', { count: Math.ceil(volume / 200) });
      })} />)}
      <Button label="Custom" onPress={() => router.push({ pathname: '/log/edit', params: { type: 'water' } })} />
    </View>
    {last !== undefined && <Txt tone="success">{last} ml saved.</Txt>}
    <Failure error={error} />
  </>;
}

export function WaterProgress({ total }: { total: number }) {
  const { settings, theme, reduceMotion } = useRuntime();
  const progress = Math.round(total / settings.waterGoal * 100);
  const fill = Math.max(0, Math.min(total / settings.waterGoal, 1));
  const width = useRef(new Animated.Value(fill)).current;
  useEffect(() => {
    if (reduceMotion) { width.setValue(fill); return; }
    const update = Animated.timing(width, { toValue: fill, duration: 240, useNativeDriver: true });
    update.start();
    return () => update.stop();
  }, [fill, reduceMotion, width]);
  return <>
    <Txt style={{ fontSize: 29, lineHeight: 36, fontWeight: '600' }}>{total.toLocaleString('en-IN')} ml</Txt>
    <View accessibilityRole="progressbar" accessibilityLabel="Daily water goal"
      accessibilityValue={{ text: progress + '% of ' + settings.waterGoal + ' ml' }}
      style={{ backgroundColor: theme.tint, height: 8, borderRadius: 999 }}>
      <Animated.View style={{ backgroundColor: theme.primaryFill, height: 8, borderRadius: 999,
        transformOrigin: 'left center', transform: [{ scaleX: width }] }} />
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
      <Card tone="blue"><WaterProgress total={query.data.total} /><WaterButtons /></Card>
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
    <Button label="Log sleep" primary tone="lilac" icon="moon-outline" onPress={() => router.push({ pathname: '/log/edit', params: { type: 'sleep' } })} />
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && <>
      <Card tone="lilac">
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
  const today = dayOf();
  const query = useQuery(db => periodHistory(db, limit), String(limit));
  const forecast = useQuery(db => readCycleEstimate(db, today), today);
  const open = query.data?.find(item => item.end_date === null);
  return <>
    <Button label={open ? 'Log period end' : 'Log period'} icon={open ? 'checkmark-outline' : 'water-outline'} primary tone="rose"
      onPress={() => router.push({ pathname: '/log/edit', params: open ? { type: 'period', id: open.id, finish: '1' } : { type: 'period' } })} />
    <State loading={forecast.data === undefined} error={forecast.error} retry={forecast.retry} />
    {forecast.data !== undefined && <CycleForecast estimate={forecast.data} today={today} />}
    <CycleCalendar estimate={forecast.data ?? null} />
    {query.data && query.data.length > 1 && <Card>
      <Section>Recent cycle lengths</Section>
      <Txt tone="muted">Days between saved period starts</Txt>
      {query.data.slice(0, 3).map((period, index) => {
        const previous = query.data?.[index + 1];
        return previous ? <Row key={period.id} title={describeDay(previous.start_date) + ' to ' + describeDay(period.start_date)}
          value={daysBetween(previous.start_date, period.start_date) + ' days'} /> : null;
      })}
    </Card>}
    <Section>Period history</Section>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && (query.data.length ? <Card>
      {query.data.map(item => <Row key={item.id} title={describeDay(item.start_date, { year: 'numeric', day: 'numeric', month: 'short' }) +
        (item.end_date ? ' to ' + describeDay(item.end_date, { year: 'numeric', day: 'numeric', month: 'short' }) : '')}
        value={item.end_date ? undefined : 'In progress'} icon="water-outline"
        detail={item.note ?? undefined} onPress={() => router.push({ pathname: '/log/edit', params: { type: 'period', id: item.id } })} />)}
      {query.data.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 24)} />}
    </Card> : <Empty>No periods logged. Add a start date to begin.</Empty>)}
  </>;
}
