import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Choices, Failure, Section, Txt, useAction } from '../../components/ui';
import { Fold } from '../../components/scenes';
import { useFeedback } from '../../components/feedback';
import { addDays, describeTime, deviceZone, epoch } from '../../domain/time';
import { useRuntime } from '../../hooks/runtime';
import type { CycleEstimate } from '../../services/cycle-estimate';
import { requestPermission } from '../../services/native-notifications';
import { updateSettings } from '../../services/settings';
import { describeDay } from '../../services/wellness';

const leads = [1, 2, 3, 7].map(days => ({ key: String(days), label: days + (days === 1 ? ' day' : ' days') }));

export function CycleForecast({ estimate, today }: { estimate: CycleEstimate | null; today: string }) {
  const { db, reload, refresh, settings, reminders, reminderError } = useRuntime();
  const router = useRouter();
  const feedback = useFeedback();
  const { busy, error, run } = useAction();
  const { cycleAlerts, cycleLeadDays, quietEnd } = settings;
  const reminderAt = estimate ? epoch(addDays(estimate.date, -cycleLeadDays), quietEnd, deviceZone()) : null;
  const scheduled = reminderAt !== null && reminders?.coverage.cycle === reminderAt && reminderAt > Date.now();
  const expired = estimate && estimate.latest < today;
  const status = !cycleAlerts ? 'Off' : scheduled ? describeTime(reminderAt)
    : reminders && (!reminders.allowed || reminders.blocked.has('cycle')) ? 'Notifications are off in system settings'
    : !estimate || expired ? 'Waiting for a period start'
    : reminderAt !== null && reminderAt <= Date.now() ? 'Reminder time passed'
    : reminderError || reminders?.errors ? 'Alert could not be scheduled'
    : 'Checking delivery…';

  const changeAlert = (enabled: boolean, days = cycleLeadDays) => void run(async () => {
    if (!db) return;
    await updateSettings(db, { cycleAlerts: enabled, cycleLeadDays: days });
    await reload();
    feedback('reminder', enabled ? 'Period reminder preferences saved.' : 'Period reminder turned off.', { count: days });
    if (enabled && !cycleAlerts && reminders?.canAskAgain !== false && !reminders?.allowed) {
      await requestPermission();
      refresh();
    }
  });

  return <Card tone="rose">
    <Section>{expired ? 'Update your cycle estimate' : 'Estimated next period'}</Section>
    {estimate && !expired ? <>
      <Txt style={{ fontSize: 27, lineHeight: 33 }}>{describeDay(estimate.date)}</Txt>
      <Txt>Estimated window {describeDay(estimate.earliest)} to {describeDay(estimate.latest)}</Txt>
      <Txt tone="muted">{estimate.gaps
        ? 'Based on ' + estimate.gaps + (estimate.gaps === 1 ? ' logged cycle.' : ' recent logged cycles.')
        : 'Using a 28-day starting estimate. Add more period starts to personalize it.'}</Txt>
    </> : <Txt tone="muted">{expired ? 'If your period has started, log the start date to update the estimate.'
      : 'Log a period start to see an estimate.'}</Txt>}
    <Fold label="Period reminder" hint={status} icon="notifications-outline">
      <View style={{ gap: 8 }}>
        <Button label={cycleAlerts ? 'Turn reminder off' : 'Turn reminder on'} icon={cycleAlerts ? 'notifications-off-outline' : 'notifications-outline'}
          disabled={busy} onPress={() => changeAlert(!cycleAlerts)} tone="rose" />
        {cycleAlerts && <>
          <Txt>Remind me before the estimated start</Txt>
          <Choices options={leads} value={String(cycleLeadDays)} onChange={days => { if (!busy) changeAlert(true, Number(days)); }} />
          <Txt tone="muted">The alert uses your quiet-hours end time ({quietEnd}).</Txt>
          {reminders && (!reminders.allowed || reminders.blocked.has('cycle')) && <Button label="Notification settings"
            onPress={() => router.push({ pathname: '/settings', params: { view: 'routine' } })} />}
        </>}
        <Failure error={error} />
      </View>
    </Fold>
  </Card>;
}
