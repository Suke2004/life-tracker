import { useRouter } from 'expo-router';
import { Button } from '../../components/ui';
import { Scene } from '../../components/scenes';
import { dayOf } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { getWellness, moods } from '../../services/wellness';

export function TodayHero() {
  const router = useRouter();
  const { settings } = useRuntime();
  const today = dayOf();
  const privateHome = settings.privateHome;
  const { data: entry } = useQuery(db => getWellness(db, today), today, { enabled: !privateHome });
  const mood = moods.find(item => item.key === entry?.mood);
  const hasEntry = !privateHome && Boolean(entry);
  return <Scene tone="rose" art={hasEntry ? 'journal' : 'bloom'} label="Daily wellness"
    headline={privateHome || !settings.displayName ? 'A moment for you' : 'Hi, ' + settings.displayName}
    detail={hasEntry ? (mood ? mood.label + ' today' : 'Today’s entry is saved') : 'How are you feeling today?'}>
    <Button label={hasEntry ? 'View today’s entry' : 'Check in'} primary tone="rose"
      icon={hasEntry && mood ? mood.icon : 'pencil-outline'} onPress={() => router.push({ pathname: '/wellness/edit', params: { date: today } })} />
  </Scene>;
}
