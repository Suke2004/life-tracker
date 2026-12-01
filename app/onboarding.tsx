import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Choices, Failure, Field, Screen, Section, Txt, useAction } from '../src/components/ui';
import { dayOf, dayRange } from '../src/domain/time';
import { parseMoney } from '../src/domain/money';
import { useRuntime } from '../src/hooks/runtime';
import { accountTypes, createAccount, type Account } from '../src/services/ledger';
import { writeSettings } from '../src/services/settings';

import { requestPermission } from '../src/services/native-notifications';

export default function Onboarding() {
  const { db, settings, reload } = useRuntime();
  const router = useRouter();
  const [name, setName] = useState('');
  const [type, setType] = useState<Account['type']>('cash');
  const [balance, setBalance] = useState('0');
  const [goal, setGoal] = useState(String(settings.waterGoal));
  const [quietStart, setQuietStart] = useState(settings.quietStart);
  const [quietEnd, setQuietEnd] = useState(settings.quietEnd);
  const [permission, setPermission] = useState('later');
  const { run, busy, error } = useAction();

  function finish() {
    void run(async () => {
      if (!db) return;
      const now = Date.now();
      await db.atomic(async tx => {
        await createAccount(tx, { id: randomUUID(), name, type, opening_balance_paise: parseMoney(balance, true), opened_at: dayRange(dayOf(now))[0] }, now);
        await writeSettings(tx, { ...settings, onboarded: true, waterGoal: Number(goal), quietStart, quietEnd });
      });
      if (permission === 'now') await requestPermission().catch(() => undefined);
      await reload();
      router.replace('/');
    });
  }

  return <Screen title="Welcome to LifeTrack" subtitle="Your money, health and schedule in one private space.">
    <Section>First account</Section>
    <Card>
      <Txt>Currency · INR (₹)</Txt>
      <Field label="Account name" value={name} onChangeText={setName} placeholder="e.g. Cash" maxLength={120} />
      <Choices options={accountTypes.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))} value={type} onChange={setType} />
      <Field label="Opening balance (₹)" value={balance} onChangeText={setBalance} keyboardType="numbers-and-punctuation" />
    </Card>
    <Section>Daily routines</Section>
    <Card>
      <Field label="Water goal (ml)" value={goal} onChangeText={setGoal} keyboardType="number-pad" />
      <Field label="Quiet hours start (HH:MM)" value={quietStart} onChangeText={setQuietStart} maxLength={5} />
      <Field label="Quiet hours end (HH:MM)" value={quietEnd} onChangeText={setQuietEnd} maxLength={5} />
      <Txt tone="muted">Quiet hours pause water alerts. Set medication and task reminders individually.</Txt>
    </Card>
    <Card>
      <Txt>Optional local notifications</Txt>
      <Choices options={[{ key: 'later', label: 'Set up later' }, { key: 'now', label: 'Ask for permission' }]} value={permission} onChange={setPermission} />
    </Card>
    <Failure error={error} />
    <Button label="Finish setup" primary busy={busy} onPress={finish} />
    <Button label="Restore an existing backup" disabled={busy} onPress={() => router.push('/restore')} />
  </Screen>;
}
