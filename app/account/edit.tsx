import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, confirm, Empty, Failure, Field, Screen, State, Txt, useAction } from '../../src/components/ui';
import { DateField } from '../../src/components/date-field';
import { inr, parseMoney } from '../../src/domain/money';
import { dayOf, dayRange } from '../../src/domain/time';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { archiveAccount, createAccount, renameAccount, type Account } from '../../src/services/ledger';
import { useFeedback } from '../../src/components/feedback';
import { Fold, Tiles } from '../../src/components/scenes';

const types = [
  { key: 'cash', label: 'Cash', art: 'coin', tone: 'gold' },
  { key: 'bank', label: 'Bank', art: 'box', tone: 'blue' },
  { key: 'wallet', label: 'Wallet', art: 'wallet', tone: 'mint' },
  { key: 'other', label: 'Other', art: 'receipt', tone: 'lilac' },
] as const;

export default function AccountRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const query = useQuery(db => id ? db.getFirstAsync<Account>('SELECT * FROM accounts WHERE id=?', id) : Promise.resolve(null), id);
  if (!id) return <AccountForm />;
  if (query.data) return <AccountForm key={id} account={query.data} />;
  return <Screen title="Account" modal tone="gold" art="wallet"><State loading={query.data === undefined} error={query.error} retry={query.retry} />
    {query.data === null && <Empty>This account could not be found.</Empty>}
  </Screen>;
}

function AccountForm({ account }: { account?: Account }) {
  const { db, refresh } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<Account['type']>(account?.type ?? 'cash');
  const [amount, setAmount] = useState('0');
  const [date, setDate] = useState(dayOf());
  const { run, busy, error } = useAction();

  return <Screen title={account ? 'Edit account' : 'New account'} modal tone="gold" art="wallet">
    <Card>
      <Field label="Account name" value={name} onChangeText={setName} maxLength={120} />
      {account ? <Txt tone="muted">Opening balance {inr(account.opening_balance_paise)} · {dayOf(account.opened_at)}</Txt> : <>
        <Tiles items={types} value={type} onChange={setType} />
        <Field label="Opening balance (₹)" value={amount} onChangeText={setAmount} keyboardType="numbers-and-punctuation" />
        <Fold label="Opening date" hint={date} icon="calendar-outline"><DateField label="Opening" date={date} onDate={setDate} max={new Date()} /></Fold>
      </>}
    </Card>
    <Failure error={error} />
    <Button label="Save account" primary tone="gold" icon="checkmark-outline" busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      const now = Date.now();
      if (account) await renameAccount(db, account.id, name, now);
      else await createAccount(db, { id: randomUUID(), type, name, opening_balance_paise: parseMoney(amount, true), opened_at: dayRange(date)[0] }, now);
      refresh();
      feedback('account', account ? 'Account updated.' : 'Account added.');
      router.back();
    })} />
    {account && account.archived_at === null && <Button label="Archive account" disabled={busy} onPress={() =>
      confirm('Archive account?', 'Its balance remains in the total. New transactions require an active account.', () => void run(async () => {
        if (!db) return;
        await archiveAccount(db, account.id, Date.now());
        refresh();
        feedback('remove', 'Account archived.');
        router.back();
      }), 'Archive')} />}
  </Screen>;
}
