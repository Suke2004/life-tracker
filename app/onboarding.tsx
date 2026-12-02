import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { Button, Card, Choices, Failure, Field, Screen, Txt, useAction } from '../src/components/ui';
import { DateField } from '../src/components/date-field';
import { Fold, Scene, SectionSwap } from '../src/components/scenes';
import { useFeedback } from '../src/components/feedback';
import { dayOf, dayRange } from '../src/domain/time';
import { parseMoney } from '../src/domain/money';
import { useRuntime } from '../src/hooks/runtime';
import { writePeriod } from '../src/services/health';
import { accountTypes, createAccount, type Account } from '../src/services/ledger';
import { permissionStatus, requestPermission } from '../src/services/native-notifications';
import { homeOptions, paletteOptions, readSettings, writeSettings } from '../src/services/settings';

const headings = ['Make it yours', 'Add a starting point', 'Choose reminders'];

export default function Onboarding() {
  const { db, settings, reload } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const { run, busy, error } = useAction();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [palette, setPalette] = useState(settings.palette);
  const [sections, setSections] = useState(settings.homeSections);
  const [addAccount, setAddAccount] = useState(false);
  const [name, setName] = useState('Cash');
  const [type, setType] = useState<Account['type']>('cash');
  const [balance, setBalance] = useState('0');
  const [recordPeriod, setRecordPeriod] = useState(false);
  const [periodStart, setPeriodStart] = useState(dayOf);
  const [periodEnd, setPeriodEnd] = useState(dayOf);
  const [inProgress, setInProgress] = useState(true);
  const [goal, setGoal] = useState(String(settings.waterGoal));
  const [cycle, setCycle] = useState(settings.cycleAlerts);
  const [water, setWater] = useState(settings.waterAlerts);
  const [money, setMoney] = useState(settings.weeklyMoneyAlerts);

  function validateBasics() {
    if (sections.money && addAccount) {
      if (!name.trim()) throw new Error('Enter a name for your account.');
      parseMoney(balance, true);
    }
    if (sections.health && (!/^\d+$/.test(goal) || Number(goal) < 1 || Number(goal) > 20000)) {
      throw new Error('Enter a water goal from 1 to 20,000 ml.');
    }
    if (sections.health && recordPeriod && !inProgress && periodEnd < periodStart) {
      throw new Error('The period end must be on or after the start.');
    }
  }

  function finish(skip = false) {
    void run(async () => {
      if (!db) return;
      const now = Date.now();
      await db.atomic(async tx => {
        const stored = await readSettings(tx);
        if (stored.onboarded) return;
        if (skip) {
          await writeSettings(tx, { ...stored, onboarded: true });
          return;
        }
        validateBasics();
        if (sections.money && addAccount) {
          await createAccount(tx, {
            id: randomUUID(), name, type, opening_balance_paise: parseMoney(balance, true), opened_at: dayRange(dayOf(now))[0],
          }, now);
        }
        if (sections.health && recordPeriod) {
          await writePeriod(tx, randomUUID(), { start_date: periodStart, end_date: inProgress ? null : periodEnd, note: null }, now);
        }
        await writeSettings(tx, {
          ...stored, onboarded: true, displayName, palette, homeSections: sections,
          waterGoal: sections.health ? Number(goal) : stored.waterGoal,
          cycleAlerts: sections.health && cycle, waterAlerts: sections.health && water, weeklyMoneyAlerts: sections.money && money,
        });
      });
      if (!skip && (sections.health && (cycle || water) || sections.money && money)) {
        await permissionStatus().then(status => {
          if (!status.allowed && status.canAskAgain) return requestPermission();
        }).catch(() => undefined);
      }
      await reload();
      feedback('welcome', 'Welcome to LifeTrack.', { count: skip ? 1 : Object.values(sections).filter(Boolean).length });
      router.replace('/');
    });
  }

  function next() {
    if (step === headings.length - 1) { finish(); return; }
    void run(async () => {
      if (step === 1) validateBasics();
      setStep(step + 1);
    });
  }

  return <Screen key={step} title="LifeTrack" subtitle={'Step ' + (step + 1) + ' of ' + headings.length}
    action={<View style={{ width: 52, height: 52, borderRadius: 16, overflow: 'hidden' }}>
      <Image source={require('../assets/icon.png')} style={{ width: 52, height: 52 }} accessible={false} />
    </View>}>
    <SectionSwap selection={String(step)}>
      <Scene tone={step === 0 ? 'rose' : step === 1 ? 'mint' : 'lilac'} art={step === 0 ? 'bloom' : step === 1 ? 'journal' : 'clock'}
        headline={headings[step]} detail={[
          'Choose what appears on Home. You can change it any time.',
          'Add a few details now or start with an empty tracker.',
          'LifeTrack asks for notification access when you finish with an alert on.',
        ][step]} />
      {step === 0 && <Card>
        <Txt>Show on Home</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {homeOptions.map(item => <Button key={item.key} label={item.label}
            icon={sections[item.key] ? 'checkmark-circle-outline' : 'ellipse-outline'} selected={sections[item.key]}
            tone={sections[item.key] ? 'rose' : undefined} onPress={() => setSections(current => ({ ...current, [item.key]: !current[item.key] }))} />)}
        </View>
        <Field label="Name on Home (optional)" value={displayName} onChangeText={setDisplayName} maxLength={30} />
        <Txt>Color theme</Txt>
        <Choices options={paletteOptions.map((item, index) => ({ ...item, tone: (['lilac', 'mint', 'gold'] as const)[index] }))}
          value={palette} onChange={setPalette} />
      </Card>}
      {step === 1 && <>
        {sections.money && <Fold label="First money account" hint={addAccount ? name : 'Optional'} icon="wallet-outline">
          <Button label="Add an INR account" selected={addAccount} icon={addAccount ? 'checkmark-circle-outline' : 'add-circle-outline'}
            onPress={() => setAddAccount(value => !value)} />
          {addAccount && <>
            <Field label="Account name" value={name} onChangeText={setName} maxLength={120} />
            <Choices options={accountTypes.map(key => ({ key, label: key[0].toUpperCase() + key.slice(1) }))} value={type} onChange={setType} />
            <Field label="Opening balance (₹)" value={balance} onChangeText={setBalance} keyboardType="numbers-and-punctuation" />
          </>}
        </Fold>}
        {sections.health && <>
          <Fold label="Latest period" hint={recordPeriod ? 'Ready to save' : 'Optional'} icon="water-outline">
            <Button label="Log my latest period" selected={recordPeriod} icon={recordPeriod ? 'checkmark-circle-outline' : 'add-circle-outline'}
              onPress={() => setRecordPeriod(value => !value)} />
            {recordPeriod && <>
              <DateField label="Start" date={periodStart} onDate={value => {
                setPeriodStart(value);
                if (periodEnd < value) setPeriodEnd(value);
              }} max={new Date()} />
              <Choices options={[{ key: 'open', label: 'In progress' }, { key: 'ended', label: 'Ended' }]}
                value={inProgress ? 'open' : 'ended'} onChange={value => setInProgress(value === 'open')} />
              {!inProgress && <DateField label="End" date={periodEnd} onDate={setPeriodEnd} max={new Date()} />}
            </>}
          </Fold>
          <Fold label="Daily water goal" hint={goal + ' ml'} icon="water-outline">
            <Field label="Water goal (ml)" value={goal} onChangeText={setGoal} keyboardType="number-pad" maxLength={5} />
          </Fold>
        </>}
        {!sections.health && !sections.money && <Txt tone="muted">You can add your first task from Schedule after setup.</Txt>}
      </>}
      {step === 2 && <Card>
        {sections.health && <>
          <ReminderChoice label="Period estimate" detail="Two days before your estimated start, once you’ve logged a period." enabled={cycle} toggle={() => setCycle(!cycle)} />
          <ReminderChoice label="Water breaks" detail="Pauses for the day when you reach your water goal." enabled={water} toggle={() => setWater(!water)} />
        </>}
        {sections.money && <ReminderChoice label="Weekly money review" detail="On Sunday if you logged income or spending that week." enabled={money} toggle={() => setMoney(!money)} />}
        <Txt tone="muted">Choose task and medicine alerts when you schedule them. You can change quiet hours and lock-screen details in Settings.</Txt>
      </Card>}
    </SectionSwap>
    <Failure error={error} />
    <Button label={step === 2 ? 'Finish setup' : 'Continue'} primary tone="rose" icon={step === 2 ? 'checkmark-outline' : 'arrow-forward-outline'} busy={busy} onPress={next} />
    {step > 0 ? <Button label="Back" icon="arrow-back-outline" disabled={busy} onPress={() => setStep(step - 1)} />
      : <>
        <Button label="Skip setup" disabled={busy} onPress={() => finish(true)} />
        <Button label="Restore an existing backup" tone="blue" icon="cloud-download-outline" disabled={busy} onPress={() => router.push('/restore')} />
      </>}
  </Screen>;
}

function ReminderChoice({ label, detail, enabled, toggle }: { label: string; detail: string; enabled: boolean; toggle: () => void }) {
  return <View style={{ gap: 4 }}>
    <Button label={label + (enabled ? ' · On' : ' · Off')} icon={enabled ? 'notifications-outline' : 'notifications-off-outline'}
      selected={enabled} tone={enabled ? 'lilac' : undefined} onPress={toggle} />
    <Txt tone="muted">{detail}</Txt>
  </View>;
}
