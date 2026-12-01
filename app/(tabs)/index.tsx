import { Button, Screen } from '../../src/components/ui';
import { Overview } from '../../src/features/home/overview';
import { useRouter } from 'expo-router';

export default function Home() {
  const router = useRouter();
  return <Screen title="Today" subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
    action={<Button label="Quick add" primary onPress={() => router.push('/quick-add')} />}>
    <Overview />
  </Screen>;
}
