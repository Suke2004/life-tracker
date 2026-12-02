import { IconButton, Screen } from '../../src/components/ui';
import { Tiles } from '../../src/components/scenes';
import { Overview } from '../../src/features/home/overview';
import { TodayHero } from '../../src/features/home/personal-hero';
import { useRouter } from 'expo-router';

export default function Home() {
  const router = useRouter();
  return <Screen title="Today" subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
    action={<IconButton name="options-outline" label="Settings" onPress={() => router.push('/settings')} />}>
    <TodayHero />
    <Tiles items={[
      { key: 'safety', label: 'Safety tools', detail: 'Contacts & check-ins', art: 'shield', tone: 'mint' },
      { key: 'quick', label: 'Quick log', detail: 'Water, spending & more', art: 'receipt', tone: 'gold' },
    ]} onChange={key => router.push(key === 'safety' ? '/safety' : '/quick-add')} />
    <Overview />
  </Screen>;
}
