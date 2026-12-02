import { useLocalSearchParams } from 'expo-router';
import { Empty, Screen, State } from '../../src/components/ui';
import { LogForm } from '../../src/features/health/log-form';
import { useQuery } from '../../src/hooks/runtime';
import { getLog, type Period, type Sleep, type Water } from '../../src/services/health';

export default function LogRoute() {
  const { id, type, finish } = useLocalSearchParams<{ id?: string; type?: string; finish?: string }>();
  const kind = type === 'sleep' || type === 'period' ? type : 'water';
  const query = useQuery(db => id ? getLog(db, kind, id) : Promise.resolve(null), kind + id);
  if (!id || query.data) {
    if (kind === 'water') return <LogForm key={id} kind={kind} entry={query.data as Water | undefined} />;
    if (kind === 'sleep') return <LogForm key={id} kind={kind} entry={query.data as Sleep | undefined} />;
    return <LogForm key={id} kind={kind} entry={query.data as Period | undefined} finish={finish === '1'} />;
  }
  return <Screen title="Log entry" modal tone="blue" art="journal"><State loading={query.data === undefined} error={query.error} retry={query.retry} />
    {query.data === null && <Empty>This entry could not be found.</Empty>}
  </Screen>;
}
