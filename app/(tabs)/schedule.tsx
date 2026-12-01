import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen } from '../../src/components/ui';
import { DueList } from '../../src/features/schedule/due-list';

export default function Schedule() {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  return <Screen title="Schedule" action={<Button label="Add task" primary onPress={() => router.push('/task/edit')} />}>
    <DueList key={view} kind="task" initial={view === 'overdue' || view === 'upcoming' ? view : 'today'} />
  </Screen>;
}
