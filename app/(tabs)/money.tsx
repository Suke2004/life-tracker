import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Choices, Empty, Field, Row, Screen, Section, State } from '../../src/components/ui';
import { Fold, Scene, SectionSwap, Tiles } from '../../src/components/scenes';
import { inr } from '../../src/domain/money';
import { addDays, dayOf, describeTime, deviceZone, epoch, monthRange, validDay } from '../../src/domain/time';
import { useQuery } from '../../src/hooks/runtime';
import { accountBalances, listTransactions, type Category, type Posting } from '../../src/services/ledger';
import { describeMonth, MonthlyFlow } from '../../src/features/finance/monthly-flow';
import { SavingsGoal } from '../../src/features/finance/savings-goal';
import { MoneyReviewSetting } from '../../src/features/finance/money-review-setting';
import { describeDay } from '../../src/services/wellness';

type Mode = 'overview' | 'accounts' | 'history' | 'transfers' | 'savings';
const modes = [{ key: 'overview', label: 'Overview', icon: 'pie-chart-outline', tone: 'gold' },
  { key: 'accounts', label: 'Accounts', icon: 'wallet-outline', tone: 'gold' },
  { key: 'history', label: 'Activity', icon: 'receipt-outline', tone: 'gold' },
  { key: 'savings', label: 'Savings', icon: 'flag-outline', tone: 'mint' }] as const;
const moneyActions = [
  { key: 'income', label: 'Add money', art: 'coin', tone: 'gold' },
  { key: 'expense', label: 'Log spending', art: 'receipt', tone: 'rose' },
  { key: 'transfer', label: 'Move money', art: 'wallet', tone: 'lilac' },
  { key: 'savings', label: 'Savings goal', art: 'flag', tone: 'mint' },
] as const;

export default function Money() {
  const { view, review, week } = useLocalSearchParams<{ view?: Mode; review?: string; week?: string }>();
  const initialWeek = typeof week === 'string' && validDay(week) && week >= '1900-01-01' && week <= dayOf() ? week : undefined;
  return <MoneyView key={[view, review, initialWeek].join(':')} initial={view === 'transfers' || modes.some(item => item.key === view) ? view! : 'overview'}
    initialWeek={initialWeek} />;
}

function MoneyView({ initial, initialWeek }: { initial: Mode; initialWeek?: string }) {
  const router = useRouter();
  const [view, setView] = useState<Exclude<Mode, 'transfers'>>(initial === 'transfers' ? 'history' : initial);
  const [selectedMonth, setMonth] = useState<string>();
  const month = selectedMonth ?? dayOf().slice(0, 7);
  const [activityMonth, setActivityMonth] = useState('');
  const [activityWeek, setActivityWeek] = useState(initialWeek);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<'' | Posting['kind']>(initial === 'transfers' ? 'transfer' : '');
  const [account, setAccount] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(30);
  const accounts = useQuery(db => accountBalances(db, Date.now() + 1));
  const categories = useQuery(db => db.getAllAsync<Category>('SELECT * FROM categories ORDER BY name'), '', { enabled: view === 'history' && Boolean(kind) });
  const history = useQuery(db => {
    const zone = deviceZone();
    const [start, end] = activityMonth ? monthRange(activityMonth, zone) : activityWeek
      ? [epoch(activityWeek, '00:00', zone), epoch(addDays(activityWeek, 7), '00:00', zone)] : [];
    return listTransactions(db, { search, kind: kind || undefined, account: account || undefined,
      category: category || undefined, start, end, limit });
  }, JSON.stringify([search, kind, account, category, activityMonth, activityWeek, limit]), { enabled: view === 'history' });
  const list = accounts.data ?? [];
  const total = list.reduce((sum, item) => sum + item.balance_paise, 0);

  function monthlyActivity(categoryId?: string) {
    setView('history');
    setActivityMonth(month);
    setActivityWeek(undefined);
    setCategory(categoryId ?? '');
    setKind(categoryId ? 'expense' : '');
    setAccount('');
    setSearch('');
    setLimit(30);
  }

  return <Screen title="Money">
    {view === 'overview' && accounts.data && <Scene tone="gold" art="pig" label="Combined balance" headline={inr(total)}
      detail={list.length ? 'Across all your accounts' : 'Add an account to get started'}>
      <Button label={list.length ? 'View accounts' : 'Add account'} icon={list.length ? 'wallet-outline' : 'add'} tone="gold"
        onPress={() => list.length ? setView('accounts') : router.push('/account/edit')} />
    </Scene>}
    {view === 'overview' && <Tiles items={moneyActions} onChange={kind => {
      if (kind === 'savings') setView('savings');
      else router.push({ pathname: '/transaction/edit', params: { kind } });
    }} />}
    <Choices options={modes} value={view} onChange={value => { setView(value); setLimit(30); }} />
    <SectionSwap selection={view}>
    <State loading={!accounts.data} error={accounts.error} retry={accounts.retry} />
    {view === 'overview' && accounts.data && <>
      <MonthlyFlow month={month} onMonth={setMonth} onHistory={monthlyActivity} />
      <MoneyReviewSetting />
    </>}
    {view === 'savings' && accounts.data && <SavingsGoal accounts={list} />}
    {view === 'accounts' && accounts.data && <>
      <Button label="Add account" icon="add" tone="gold" primary onPress={() => router.push('/account/edit')} />
      {[false, true].map(archived => {
        const matching = list.filter(item => Boolean(item.archived_at) === archived);
        return matching.length > 0 && <Card key={String(archived)}>
          <Section>{archived ? 'Archived accounts' : 'Active accounts'}</Section>
          {matching.map(item => <Row key={item.id} title={item.name} detail={item.type} icon="wallet-outline" tone="gold"
            value={inr(item.balance_paise)} onPress={() => router.push({ pathname: '/account/edit', params: { id: item.id } })} />)}
        </Card>;
      })}
      {list.length === 0 && <Empty>Add an account to start tracking money.</Empty>}
    </>}
    {view === 'history' && <>
      {activityWeek && <Button label={'Week of ' + describeDay(activityWeek) + ' · Clear week'} icon="close-outline"
        onPress={() => { setActivityWeek(undefined); setLimit(30); }} />}
      {activityMonth && <Button label={describeMonth(activityMonth) + ' · Clear month'} icon="close-outline"
        onPress={() => { setActivityMonth(''); setLimit(30); }} />}
      <Fold label="Search and filters" hint={category ? 'Filtered by spending category' : 'Find an entry by name, account or type'}
        initialOpen={Boolean(kind)} active={Boolean(search || kind || account || category)} icon="search-outline">
      <Field label="Search transactions" value={search} onChangeText={value => { setSearch(value); setLimit(30); }} placeholder="Reason or note" />
        <Choices options={[{ key: '', label: 'All types' }, { key: 'income', label: 'Income' }, { key: 'expense', label: 'Expense' }, { key: 'transfer', label: 'Transfers' }]}
          value={kind} onChange={value => { setKind(value); setCategory(''); setLimit(30); }} />
      {list.length > 0 && <Choices options={[{ key: '', label: 'All accounts' }, ...list.map(item => ({ key: item.id, label: item.name }))]}
        value={account} onChange={value => { setAccount(value); setLimit(30); }} />}
      {(kind === 'expense' || kind === 'income') && <Choices
        options={[{ key: '', label: 'All categories' }, ...(categories.data ?? []).filter(item => item.kind === kind).map(item => ({ key: item.id, label: item.name }))]}
        value={category} onChange={value => { setCategory(value); setLimit(30); }} />}
      </Fold>
      <State loading={!history.data} error={history.error} retry={history.retry} />
      {history.data && (history.data.length > 0 ? <Card>
        {history.data.map(item => <Row key={item.id} title={item.reason}
          tone={item.kind === 'expense' ? 'rose' : item.kind === 'income' ? 'mint' : 'lilac'}
          icon={item.kind === 'expense' ? 'arrow-up-outline' : item.kind === 'income' ? 'arrow-down-outline' : 'swap-horizontal-outline'}
          detail={[item.kind === 'transfer' ? [item.from_name, item.to_name].join(' → ') : item.from_name ?? item.to_name, item.category_name, describeTime(item.occurred_at)].filter(Boolean).join(' · ')}
          value={(item.kind === 'income' ? '+' : item.kind === 'expense' ? '−' : '') + inr(item.amount_paise)}
          onPress={() => router.push({ pathname: '/transaction/edit', params: { id: item.id } })} />)}
        {history.data.length >= limit && <Button label="Load more" onPress={() => setLimit(limit + 30)} />}
      </Card> : <Empty>No matching transactions.</Empty>)}
    </>}
    </SectionSwap>
  </Screen>;
}
