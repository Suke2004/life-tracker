import { Linking } from 'react-native';
import { Button, Card, Failure, Txt, useAction } from '../../components/ui';
import { describeTime } from '../../domain/time';
import { useRuntime } from '../../hooks/runtime';
import { channels, requestPermission, scheduleTest } from '../../services/native-notifications';
import { useFeedback } from '../../components/feedback';
import { Fold } from '../../components/scenes';

export function ReminderSettings() {
  const { reminders: status, reminderError, refresh } = useRuntime();
  const feedback = useFeedback();
  const { run, error, busy } = useAction();

  return <Card>
    {status ? <Txt>Notifications {status.allowed ? 'allowed' : status.permission === 'undetermined' ? 'awaiting permission' : 'off'}</Txt> : <Txt>Checking notification access…</Txt>}
    <Fold label="Delivery details" icon="information-circle-outline">
    {status && <Txt tone="muted">{status.exact === true ? 'Android reports exact-alarm capability. Delivery remains subject to system settings.'
      : status.exact === false ? 'Android is using best-effort timing. Alerts can arrive late.' : 'Exact-alarm capability is unverified on this device.'}</Txt>}
    {status && status.blocked.size > 0 && <Txt tone="warning">Disabled channels · {[...status.blocked].map(id => channels[id]).join(', ')}</Txt>}
    {status && (Object.keys(channels) as (keyof typeof channels)[]).map(id =>
      status.coverage[id] ? <Txt key={id}>{channels[id]} scheduled through {describeTime(status.coverage[id]!)}</Txt> : null)}
    {status?.limited && <Txt tone="warning">The pending-alert limit shortened coverage. Reopen LifeTrack before the times shown above.</Txt>}
    <Txt tone="muted">Routine alerts renew when you reopen LifeTrack, up to 14 days ahead. A cycle alert is scheduled separately for your next estimate. System settings can affect delivery.</Txt>
    </Fold>
    {(reminderError || Boolean(status?.errors)) && <Txt tone="warning">Some reminders could not sync. Recheck notification settings and retry.</Txt>}
    {status && !status.allowed && status.canAskAgain && <Button label="Allow notifications" disabled={busy} onPress={() => void run(async () => {
      const permission = await requestPermission();
      refresh();
      if (permission.granted) feedback('reminder', 'Notifications enabled.');
    })} />}
    <Button label="Open system settings" onPress={() => void run(async () => { await Linking.openSettings(); })} />
    <Button label="Recheck reminders" onPress={refresh} />
    <Button label="Schedule test alert (15 seconds)" disabled={!status?.allowed || status.blocked.has('schedule')} busy={busy} onPress={() => void run(async () => {
      await scheduleTest();
      feedback('reminder', 'Test alert scheduled.');
    })} />
    <Failure error={error} />
  </Card>;
}
