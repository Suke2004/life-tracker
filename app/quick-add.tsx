import { useRouter } from 'expo-router';
import { Card, Row, Screen, Section } from '../src/components/ui';
import { WaterButtons } from '../src/features/health/log-views';

export default function QuickAdd() {
  const router = useRouter();
  return <Screen title="Quick add" modal>
    <Card>
      <Row title="Expense" onPress={() => router.replace({ pathname: '/transaction/edit', params: { kind: 'expense' } })} />
      <Row title="Income" onPress={() => router.replace({ pathname: '/transaction/edit', params: { kind: 'income' } })} />
      <Row title="Transfer" onPress={() => router.replace({ pathname: '/transaction/edit', params: { kind: 'transfer' } })} />
    </Card>
    <Card><Section>Water</Section><WaterButtons /></Card>
    <Card>
      <Row title="Medication check-in" onPress={() => { router.back(); router.navigate({ pathname: '/health', params: { view: 'medicine' } }); }} />
      <Row title="Task" onPress={() => router.replace('/task/edit')} />
      <Row title="Sleep" onPress={() => router.replace({ pathname: '/log/edit', params: { type: 'sleep' } })} />
      <Row title="Period" onPress={() => router.replace({ pathname: '/log/edit', params: { type: 'period' } })} />
    </Card>
  </Screen>;
}
