import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Choices, Empty, Field, Row, Screen, Section, State, Txt } from '../../src/components/ui';
import { inr } from '../../src/domain/money';
import { describeTime } from '../../src/domain/time';
import { useQuery } from '../../src/hooks/runtime';
import { accountBalances, listTransactions, type Category, type Posting } from '../../src/services/ledger';

type Mode = 'accounts' | 'history' | 'transfers';
const modes = [{ key: 'accounts', label: 'Accounts' }, { key: 'history', label: 'Transactions' }, { key: 'transfers', label: 'Transfers' }] as const;

export default function Money() {
  const { view } = useLocalSearchParams<{ view?: Mode }>();
  return <MoneyView key={view} initial={view === 'history' ? view : 'accounts'} />;
}

function MoneyView({ initial }: { initial: Mode }) {
  const router = useRouter();
  const [view, setView] = useState<Mode>(initial);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<'' | Posting['kind']>('');
  const [account, setAccount] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(30);
  const accounts = useQuery(db => accountBalances(db, Date.now() + 1));
  const categories = useQuery(db => db.getAllAsync<Category>('SELECT * FROM categories ORDER BY name'));
  const history = useQuery(db => view === 'accounts' ? Promise.resolve([]) : listTransactions(db, {
    search, kind: view === 'transfers' ? 'transfer' : kind || undefined, account: account || undefined,
    category: view === 'history' ? category || undefined : undefined, limit,
  }), JSON.stringify([view, search, kind, account, category, limit]));
  const list = accounts.data ?? [];
  const total = list.reduce((sum, item) => sum + item.balance_paise, 0);

  return <Screen title="Money" action={<Button label={view === 'accounts' ? 'Add account' : view === 'transfers' ? 'Transfer' : 'Add entry'} primary
    onPress={() => view === 'accounts' ? router.push('/account/edit') : router.push({ pathname: '/transaction/edit', params: { kind: view === 'transfers' ? 'transfer' : 'expense' } })} />}>
    <Choices options={modes} value={view} onChange={value => { setView(value); setLimit(30); }} />
    <State loading={!accounts.data} error={accounts.error} retry={accounts.retry} />
    {view === 'accounts' && accounts.data && <>
      <Card><Txt tone="muted">Combined balance</Txt><Txt style={{ fontSize: 31, lineHeight: 37, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{inr(total)}</Txt></Card>
      {[false, true].map(archived => {
        const matching = list.filter(item => Boolean(item.archived_at) === archived);
        return matching.length > 0 && <Card key={String(archived)}>
          <Section>{archived ? 'Archived accounts' : 'Active accounts'}</Section>
          {matching.map(item => <Row key={item.id} title={item.name} detail={item.type}
            value={inr(item.balance_paise)} onPress={() => router.push({ pathname: '/account/edit', params: { id: item.id } })} />)}
        </Card>;
      })}
      {list.length === 0 && <Empty>Add an account to start tracking money.</Empty>}
    </>}
    {view !== 'accounts' && <>
      <Field label="Search transactions" value={search} onChangeText={value => { setSearch(value); setLimit(30); }} placeholder="Reason or note" />
      {view === 'history' && <>
        <Choices options={[{ key: '', label: 'All types' }, { key: 'income', label: 'Income' }, { key: 'expense', label: 'Expense' }, { key: 'transfer', label: 'Transfer' }]}
          value={kind} onChange={value => { setKind(value); setCategory(''); setLimit(30); }} />
      </>}
      {list.length > 0 && <Choices options={[{ key: '', label: 'All accounts' }, ...list.map(item => ({ key: item.id, label: item.name }))]}
        value={account} onChange={value => { setAccount(value); setLimit(30); }} />}
      {view === 'history' && (kind === 'expense' || kind === 'income') && <Choices
        options={[{ key: '', label: 'All categories' }, ...(categories.data ?? []).filter(item => item.kind === kind).map(item => ({ key: item.id, label: item.name }))]}
        value={category} onChange={value => { setCategory(value); setLimit(30); }} />}
      <State loading={!history.data} error={history.error} retry={history.retry} />
      {history.data && (history.data.length > 0 ? <Card>
        {history.data.map(item => <Row key={item.id} title={item.reason}
          detail={[item.kind === 'transfer' ? [item.from_name, item.to_name].join(' → ') : item.from_name ?? item.to_name, item.category_name, describeTime(item.occurred_at)].filter(Boolean).join(' · ')}
          value={(item.kind === 'income' ? '+' : item.kind === 'expense' ? '−' : '') + inr(item.amount_paise)}
          onPress={() => router.push({ pathname: '/transaction/edit', params: { id: item.id } })} />)}
        {history.data.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 30)} />}
      </Card> : <Empty>No matching transactions.</Empty>)}
    </>}
  </Screen>;
}
