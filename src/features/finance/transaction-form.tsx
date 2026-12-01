import { useState } from 'react';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Choices, confirm, Empty, Failure, Field, Screen, State, Txt, useAction } from '../../components/ui';
import { DateField } from '../../components/date-field';
import { dayOf, parseLocal, timeOf } from '../../domain/time';
import { decimal, parseMoney } from '../../domain/money';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { accountBalances, kinds, ledger, type Category, type Transaction } from '../../services/ledger';

export function TransactionForm({ existing, initial }: { existing?: Transaction; initial: Transaction['kind'] }) {
  const { db, refresh } = useRuntime();
  const router = useRouter();
  const [stamp] = useState(() => existing?.occurred_at ?? Date.now());
  const [requestId] = useState(randomUUID);
  const [kind, setKind] = useState(existing?.kind ?? initial);
  const [amount, setAmount] = useState(existing ? decimal(existing.amount_paise) : '');
  const [from, setFrom] = useState(existing?.from_account_id ?? '');
  const [to, setTo] = useState(existing?.to_account_id ?? '');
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
  const source = from || options[0]?.key || '';
  const destination = to || (kind === 'transfer' ? options.find(option => option.key !== source)?.key : options[0]?.key) || '';
  const categoryId = categories.some(item => item.id === category) ? category : categories.find(item => item.name === 'Other')?.id ?? categories[0]?.id;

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
          const { Alert } = require('react-native') as typeof import('react-native');
          Alert.alert('Negative balance', 'This debit will leave the selected account below zero.', [
            { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' }, { text: 'Save', onPress: () => resolve(true) },
          ], { cancelable: true, onDismiss: () => resolve(false) });
        });
        if (!accepted) return;
      }
      if (existing) await service.update(existing.id, input);
      else await service.create(input, requestId);
      refresh();
      router.back();
    });
  }

  return <Screen title={existing ? 'Edit transaction' : 'New transaction'} modal>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && options.length === 0 ? <Empty>Add an active account in Money before posting a transaction.</Empty> : null}
    {options.length > 0 && <>
      <Choices options={kinds.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))} value={kind} onChange={setKind} />
      <Card>
        <Field label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" autoFocus={!existing} maxLength={12} />
        {kind !== 'income' && <><Txt>{kind === 'transfer' ? 'From account' : 'Account'}</Txt><Choices options={options} value={source} onChange={setFrom} /></>}
        {kind !== 'expense' && <><Txt>{kind === 'transfer' ? 'To account' : 'Account'}</Txt><Choices options={options} value={destination} onChange={setTo} /></>}
        {kind !== 'transfer' && <><Txt>Category</Txt><Choices options={categories.map(item => ({ key: item.id, label: item.name }))} value={categoryId ?? ''} onChange={setCategory} /></>}
        <Field label="Reason" value={reason} onChangeText={setReason} maxLength={120} placeholder={kind === 'transfer' ? 'Internal transfer' : 'e.g. Lunch'} />
        <DateField label="Transaction" date={date} time={time} onDate={setDate} onTime={setTime} max={new Date()} />
        <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} />
      </Card>
      <Failure error={error} />
      <Button label="Save transaction" primary busy={busy} onPress={existing ? () => confirm('Save changes?', 'Balances and reports will be recalculated.', save, 'Save') : save} />
      {existing && <Button label="Delete transaction" danger disabled={busy} onPress={() =>
        confirm('Delete transaction?', 'This reverses its effect on balances and reports.', () => void run(async () => {
          if (!db) return;
          await ledger(db, randomUUID).remove(existing.id);
          refresh();
          router.back();
        }), 'Delete', true)} />}
    </>}
  </Screen>;
}
