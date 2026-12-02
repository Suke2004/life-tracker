import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Choices, confirm, Empty, Failure, Field, Screen, State, Txt, useAction } from '../../components/ui';
import { DateField } from '../../components/date-field';
import { dayOf, parseLocal, timeOf } from '../../domain/time';
import { decimal, parseMoney } from '../../domain/money';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { accountBalances, kinds, ledger, type Category, type Transaction } from '../../services/ledger';
import { savingsProgress } from '../../services/savings';
import { useFeedback } from '../../components/feedback';
import { Fold } from '../../components/scenes';
import type { Tone } from '../../theme/theme';

const copy = {
  expense: { label: 'Spend', title: 'Log spending', saved: 'Expense saved.', icon: 'arrow-up-outline', tone: 'rose' },
  income: { label: 'Income', title: 'Add money', saved: 'Income saved.', icon: 'arrow-down-outline', tone: 'gold' },
  transfer: { label: 'Transfer', title: 'Move money', saved: 'Transfer saved.', icon: 'swap-horizontal-outline', tone: 'lilac' },
} as const;

export function TransactionForm({ existing, initial, preferredTo }: { existing?: Transaction; initial: Transaction['kind']; preferredTo?: string }) {
  const { db, refresh, settings } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const [stamp] = useState(() => existing?.occurred_at ?? Date.now());
  const [requestId] = useState(randomUUID);
  const [kind, setKind] = useState(existing?.kind ?? initial);
  const [amount, setAmount] = useState(existing ? decimal(existing.amount_paise) : '');
  const [from, setFrom] = useState(existing?.from_account_id ?? '');
  const [to, setTo] = useState(existing?.to_account_id ?? preferredTo ?? '');
  const [category, setCategory] = useState(existing?.category_id ?? '');
  const [reason, setReason] = useState(existing?.reason ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(dayOf(stamp));
  const [time, setTime] = useState(timeOf(stamp));
  const { run, busy, error } = useAction();
  const query = useQuery(async connection => ({
    accounts: await accountBalances(connection, Date.now() + 1),
    categories: await connection.getAllAsync<Category>('SELECT * FROM categories ORDER BY name COLLATE NOCASE'),
  }));
  const accounts = query.data?.accounts.filter(account => !account.archived_at || account.id === existing?.from_account_id || account.id === existing?.to_account_id) ?? [];
  const options = accounts.map(account => ({ key: account.id, label: account.name }));
  const categories = query.data?.categories.filter(item => item.kind === kind && (!item.archived_at || item.id === existing?.category_id)) ?? [];
  const requestedTo = options.find(item => item.key === to)?.key;
  const source = (kind === 'transfer' && from === requestedTo ? '' : from)
    || options.find(item => kind !== 'transfer' || item.key !== requestedTo)?.key || '';
  const destination = requestedTo || (kind === 'transfer' ? options.find(option => option.key !== source)?.key : options[0]?.key) || '';
  const categoryId = categories.some(item => item.id === category) ? category : categories.find(item => item.name === 'Other')?.id ?? categories[0]?.id;
  const accountSummary = [kind === 'income' ? null : options.find(item => item.key === source)?.label,
    kind === 'expense' ? null : options.find(item => item.key === destination)?.label].filter(Boolean).join(' → ');
  const selectedCategory = categories.find(item => item.id === categoryId)?.name;

  function save() {
    void run(async () => {
      if (!db) return;
      const service = ledger(db, randomUUID);
      const input = {
        kind, amount_paise: parseMoney(amount), reason: reason.trim() || (kind === 'transfer' ? 'Internal transfer' : ''),
        note: note.trim() || null, occurred_at: date === dayOf(stamp) && time === timeOf(stamp) ? stamp : parseLocal(date, time),
        from_account_id: kind === 'income' ? null : source || null,
        to_account_id: kind === 'expense' ? null : destination || null,
        category_id: kind === 'transfer' ? null : categoryId ?? null,
      };
      const currentAccount = accounts.find(account => account.id === input.from_account_id);
      const originalDebit = existing?.from_account_id === currentAccount?.id ? existing?.amount_paise ?? 0 : 0;
      if (currentAccount && currentAccount.balance_paise + originalDebit < input.amount_paise) {
        const accepted = await new Promise<boolean>(resolve => {
          // Both exits resolve so cancelling the warning releases the save lock.
          Alert.alert('Negative balance', 'This debit will leave the selected account below zero.', [
            { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' }, { text: 'Save', onPress: () => resolve(true) },
          ], { cancelable: true, onDismiss: () => resolve(false) });
        });
        if (!accepted) return;
      }
      if (existing) await service.update(existing.id, input);
      else await service.create(input, requestId);
      refresh();
      const goal = settings?.savingsGoal;
      const savedAccount = accounts.find(item => item.id === goal?.accountId && item.archived_at === null);
      const contribution = (posting: typeof input) => posting.to_account_id === savedAccount?.id ? posting.amount_paise
        : posting.from_account_id === savedAccount?.id ? -posting.amount_paise : 0;
      const before = goal && savedAccount ? savingsProgress(savedAccount.balance_paise, goal.targetPaise) : null;
      const after = before && savedAccount && goal
        ? savingsProgress(savedAccount.balance_paise + contribution(input) - (existing ? contribution(existing) : 0), goal.targetPaise) : null;
      const message = existing ? 'Transaction updated.' : copy[kind].saved;
      feedback(kind, before && after && after.level > before.level
        ? message + ' Savings level ' + (after.level + 1) + ' reached.' : message,
      { paise: input.amount_paise, operation: existing ? 'edit' : undefined,
        level: before && after && after.level > before.level ? after.level + 1 : undefined });
      router.back();
    });
  }

  return <Screen title={existing ? 'Edit transaction' : copy[kind].title} modal tone={copy[kind].tone}
    art={kind === 'transfer' ? 'wallet' : 'pig'}>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && options.length === 0 && <>
      <Empty>Add an account to start tracking your money.</Empty>
      <Button label="Add account" primary tone="gold" icon="wallet-outline" onPress={() => router.push('/account/edit')} />
    </>}
    {options.length > 0 && <>
      <Choices options={kinds.map(key => ({ key, label: copy[key].label, icon: copy[key].icon, tone: copy[key].tone as Tone }))}
        value={kind} onChange={setKind} />
      <Card tone={copy[kind].tone}>
        <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={12}
          placeholder="0.00" style={{ fontSize: 25, minHeight: 58 }} />
        <Field label="Reason" value={reason} onChangeText={setReason} maxLength={120}
          placeholder={kind === 'transfer' ? 'Internal transfer' : kind === 'income' ? 'e.g. Allowance or salary' : 'e.g. Lunch'} />
      </Card>
      <Fold label={kind === 'transfer' ? 'From and to accounts' : 'Account and category'} initialOpen={kind === 'transfer'}
        hint={[accountSummary, selectedCategory].filter(Boolean).join(' · ') || undefined} icon="wallet-outline">
        {kind !== 'income' && <><Txt>{kind === 'transfer' ? 'From account' : 'Account'}</Txt><Choices options={options} value={source}
          onChange={id => { setFrom(id); if (kind === 'transfer' && id === destination) setTo(options.find(item => item.key !== id)?.key ?? ''); }} /></>}
        {kind !== 'expense' && <><Txt>{kind === 'transfer' ? 'To account' : 'Account'}</Txt><Choices options={options} value={destination}
          onChange={id => { setTo(id); if (kind === 'transfer' && id === source) setFrom(options.find(item => item.key !== id)?.key ?? ''); }} /></>}
        {kind !== 'transfer' && <><Txt>Category</Txt><Choices options={categories.map(item => ({ key: item.id, label: item.name }))} value={categoryId ?? ''} onChange={setCategory} /></>}
      </Fold>
      <Fold label="Date and note" hint={date} icon="calendar-outline">
        <DateField label="Transaction" date={date} time={time} onDate={setDate} onTime={setTime} max={new Date()} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} />
      </Fold>
      <Failure error={error} />
      <Button label="Save transaction" primary tone={copy[kind].tone} icon="checkmark-outline" busy={busy}
        onPress={existing ? () => confirm('Save changes?', 'Balances and reports will be recalculated.', save, 'Save') : save} />
      {existing && <Button label="Delete transaction" danger disabled={busy} onPress={() =>
        confirm('Delete transaction?', 'This reverses its effect on balances and reports.', () => void run(async () => {
          if (!db) return;
          await ledger(db, randomUUID).remove(existing.id);
          refresh();
          feedback(existing.kind, 'Transaction deleted.', { paise: existing.amount_paise, operation: 'delete' });
          router.back();
        }), 'Delete', true)} />}
    </>}
  </Screen>;
}
