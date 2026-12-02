import { useRouter } from 'expo-router';
import { Card, Row, Screen, Section } from '../src/components/ui';
import { Fold, Tiles } from '../src/components/scenes';
import { WaterButtons } from '../src/features/health/log-views';
import { useQuery, useRuntime } from '../src/hooks/runtime';
import { periodHistory } from '../src/services/health';

const quick = [
  { key: 'wellness', label: 'Check in', art: 'bloom', tone: 'rose' },
  { key: 'expense', label: 'Log spending', art: 'receipt', tone: 'gold' },
] as const;

export default function QuickAdd() {
  const router = useRouter();
  const { settings } = useRuntime();
  const latestPeriod = useQuery(db => periodHistory(db, 1));
  const open = latestPeriod.data?.[0]?.end_date === null ? latestPeriod.data[0] : null;
  return <Screen title="Quick add" subtitle="What would you like to log?" modal tone="rose" art="journal">
    <Tiles items={quick} onChange={key => {
      if (key === 'wellness') router.replace('/wellness/edit');
      else router.replace({ pathname: '/transaction/edit', params: { kind: 'expense' } });
    }} />
    <Card tone="blue"><Section>Water</Section><WaterButtons /></Card>
    <Fold label="More health logs" hint="Cycle, sleep and medication" icon="heart-outline">
      <Row title={open ? 'Log period end' : 'Log period'} icon={open ? 'checkmark-outline' : 'water-outline'} tone="rose"
        onPress={() => router.replace({ pathname: '/log/edit', params: open ? { type: 'period', id: open.id, finish: '1' } : { type: 'period' } })} />
      <Row title="Sleep" icon="moon-outline" tone="lilac" onPress={() => router.replace({ pathname: '/log/edit', params: { type: 'sleep' } })} />
      <Row title="Medication check-in" icon="medical-outline" tone="mint" onPress={() => router.dismissTo({ pathname: '/health', params: { view: 'medicine' } })} />
    </Fold>
    <Fold label="More money options" hint="Income and transfers" icon="wallet-outline">
      <Row title="Income" icon="cash-outline" tone="gold" onPress={() => router.replace({ pathname: '/transaction/edit', params: { kind: 'income' } })} />
      <Row title="Transfer" icon="swap-horizontal-outline" tone="lilac" onPress={() => router.replace({ pathname: '/transaction/edit', params: { kind: 'transfer' } })} />
      <Row title={settings.savingsGoal ? 'Savings progress' : 'Set a savings goal'} icon="flag-outline" tone="mint"
        onPress={() => router.dismissTo({ pathname: '/money', params: { view: 'savings' } })} />
    </Fold>
    <Fold label="Plans" hint="Add a task" icon="calendar-outline">
      <Row title="New task" icon="calendar-outline" tone="lilac" onPress={() => router.replace('/task/edit')} />
    </Fold>
  </Screen>;
}
