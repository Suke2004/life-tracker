import { useLocalSearchParams } from 'expo-router';
import { Empty, Screen, State } from '../../src/components/ui';
import { TransactionForm } from '../../src/features/finance/transaction-form';
import { useQuery } from '../../src/hooks/runtime';
import { getPosting } from '../../src/services/ledger';

export default function TransactionRoute() {
  const { id, kind, to } = useLocalSearchParams<{ id?: string; kind?: string; to?: string }>();
  const query = useQuery(db => id ? getPosting(db, id) : Promise.resolve(null), id);
  if (!id) return <TransactionForm key={kind + ':' + to} initial={kind === 'income' || kind === 'transfer' ? kind : 'expense'} preferredTo={to} />;
  if (query.data) return <TransactionForm key={id} existing={query.data} initial={query.data.kind} />;
  return <Screen title="Transaction" modal tone="gold" art="receipt">
    <State loading={query.data === undefined} error={query.error} retry={query.retry} />
    {query.data === null && <Empty>This transaction could not be found.</Empty>}
  </Screen>;
}
