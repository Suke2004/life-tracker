import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Screen } from '../../src/components/ui';
import { DueList } from '../../src/features/schedule/due-list';

export default function Schedule() {
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  return <Screen title="Schedule" tone="lilac" art="calendar">
    <Button label="Add task" primary tone="lilac" icon="add" onPress={() => router.push('/task/edit')} />
    <DueList key={view} kind="task" initial={view === 'overdue' || view === 'upcoming' ? view : 'today'} />
  </Screen>;
}
