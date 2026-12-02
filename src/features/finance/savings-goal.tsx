import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Animated, View } from 'react-native';
import { Button, Card, Choices, confirm, Failure, Field, Row, Section, Txt, useAction } from '../../components/ui';
import { Fold } from '../../components/scenes';
import { useFeedback } from '../../components/feedback';
import { decimal, inr, parseMoney } from '../../domain/money';
import { useRuntime } from '../../hooks/runtime';
import type { accountBalances } from '../../services/ledger';
import { savingsProgress, setSavingsGoal } from '../../services/savings';
import { toneColors, typography } from '../../theme/theme';

export function SavingsGoal({ accounts }: { accounts: Awaited<ReturnType<typeof accountBalances>> }) {
  const { settings, theme, db, reload } = useRuntime();
  const router = useRouter();
  const feedback = useFeedback();
  const { run, busy, error } = useAction();
  const goal = settings.savingsGoal;
  const account = accounts.find(item => item.id === goal?.accountId);
  const active = accounts.filter(item => item.archived_at === null);
  const progress = goal && account ? savingsProgress(account.balance_paise, goal.targetPaise) : null;
  const colors = toneColors(theme.dark, 'mint');
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState('');
  const [amount, setAmount] = useState('');

  function edit() {
    setSelected(active.find(item => item.id === goal?.accountId)?.id ?? active[0]?.id ?? '');
    setAmount(goal ? decimal(goal.targetPaise) : '');
    setEditing(true);
  }

  function save() {
    void run(async () => {
      if (!db) return;
      if (!selected) throw new Error('Choose a savings account.');
      await setSavingsGoal(db, { accountId: selected, targetPaise: parseMoney(amount) });
      await reload();
      setEditing(false);
      feedback('savings', 'Savings goal saved.');
    });
  }

  return <Card tone="mint">
    <Section>Savings goal</Section>
    {goal && account && progress ? <>
      <View style={{ gap: 6 }}>
        <Txt style={{ color: colors.ink, fontFamily: typography.heading, fontSize: 30, lineHeight: 35 }}>
          {inr(account.balance_paise)}
        </Txt>
        <Txt>of {inr(goal.targetPaise)} in {account.name}</Txt>
      </View>
      <SavingsMeter fraction={progress.fraction} />
      <Txt style={{ fontFamily: typography.strong }}>Level {progress.level + 1} · {progress.thresholds[progress.level].name}</Txt>
      {progress.next && <Txt tone="muted">{inr(progress.remaining)} to reach {progress.next.name}</Txt>}
      {account.archived_at !== null ? <Txt tone="warning">Choose an active account to keep adding to this goal.</Txt> :
        <Button label={active.length > 1 ? 'Move money to savings' : 'Log savings deposit'} primary tone="mint" icon="arrow-down-outline"
          onPress={() => router.push({ pathname: '/transaction/edit', params: { kind: active.length > 1 ? 'transfer' : 'income', to: account.id } })} />}
      <Fold label="See levels" icon="layers-outline">
        {progress.thresholds.map((item, index) => <Row key={item.percent} title={'Level ' + (index + 1) + ' · ' + item.name}
          detail={progress.level >= index ? 'Reached' : item.percent + '% of goal'} value={inr(item.amount)}
          icon={progress.level >= index ? 'checkmark-circle-outline' : 'ellipse-outline'} tone="mint" />)}
      </Fold>
    </> : <Txt tone="muted">{goal ? 'Select an account to reconnect your goal.' : 'Set a target and choose the account where you keep your savings.'}</Txt>}
    {editing && active.length > 0 ? <View style={{ gap: 10 }}>
      <Txt>Savings account</Txt>
      <Choices options={active.map(item => ({ key: item.id, label: item.name }))} value={selected} onChange={setSelected} />
      <Field label="Target amount (₹)" keyboardType="decimal-pad" maxLength={12} placeholder="5000.00" value={amount} onChangeText={setAmount} />
      <Button label="Save goal" primary tone="mint" icon="checkmark-outline" busy={busy} onPress={save} />
      <Button label="Cancel" disabled={busy} onPress={() => setEditing(false)} />
      {goal && <Button label="Remove goal" danger disabled={busy} onPress={() => confirm('Remove savings goal?',
        'Remove the savings target from Money?', () => void run(async () => {
          if (!db) return;
          await setSavingsGoal(db, null);
          await reload();
          setEditing(false);
          feedback('remove', 'Savings goal removed.');
        }), 'Remove', true)} />}
    </View> : active.length > 0 && <Button label={goal ? 'Edit goal' : 'Set savings goal'} icon={goal ? 'pencil-outline' : 'flag-outline'}
      tone="mint" onPress={edit} primary={!goal} />}
    {active.length === 0 && <Button label="Add savings account" icon="wallet-outline" onPress={() => router.push('/account/edit')} />}
    <Failure error={error} />
  </Card>;
}

function SavingsMeter({ fraction }: { fraction: number }) {
  const { theme, reduceMotion } = useRuntime();
  const colors = toneColors(theme.dark, 'mint');
  const filled = useRef(new Animated.Value(fraction)).current;
  useEffect(() => {
    if (reduceMotion) { filled.setValue(fraction); return; }
    const update = Animated.timing(filled, { toValue: fraction, duration: 320, useNativeDriver: true });
    update.start();
    return () => update.stop();
  }, [filled, fraction, reduceMotion]);
  return <View accessibilityRole="progressbar" accessibilityLabel="Savings goal progress"
    accessibilityValue={{ min: 0, now: Math.floor(fraction * 100), max: 100 }}
    style={{ backgroundColor: theme.card, borderColor: colors.ink, borderWidth: 1, borderRadius: 12, height: 13, overflow: 'hidden' }}>
    <Animated.View pointerEvents="none" style={{ flex: 1, transformOrigin: 'left center', transform: [{ scaleX: filled }] }}>
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id="goal-fill" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset={0} stopColor={colors.fill} /><Stop offset={1} stopColor={colors.accent} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" rx={5} fill="url(#goal-fill)" />
      </Svg>
    </Animated.View>
  </View>;
}
