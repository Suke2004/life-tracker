import { Linking } from 'react-native';
import { Button, Card, Failure, Txt, useAction } from '../../components/ui';
import { describeTime } from '../../domain/time';
import { useRuntime } from '../../hooks/runtime';
import { channels, requestPermission, scheduleTest } from '../../services/native-notifications';

export function ReminderSettings() {
  const { reminders: status, reminderError, refresh } = useRuntime();
  const { run, error, busy } = useAction();

  return <Card>
    {status ? <Txt>Notifications {status.allowed ? 'allowed' : status.permission === 'undetermined' ? 'awaiting permission' : 'off'}</Txt> : <Txt>Checking notification access…</Txt>}
    {status && <Txt tone="muted">{status.exact === true ? 'Android reports exact-alarm capability. Delivery remains subject to system settings.'
      : status.exact === false ? 'Android is using best-effort timing. Alerts can arrive late.' : 'Exact-alarm capability is unverified on this device.'}</Txt>}
    {status && status.blocked.size > 0 && <Txt tone="warning">Disabled channels · {[...status.blocked].map(id => channels[id]).join(', ')}</Txt>}
    {status && (Object.keys(channels) as (keyof typeof channels)[]).map(id =>
      status.coverage[id] ? <Txt key={id}>{channels[id]} scheduled through {describeTime(status.coverage[id]!)}</Txt> : null)}
    {status?.limited && <Txt tone="warning">The pending-alert limit shortened coverage. Reopen LifeTrack before the times shown above.</Txt>}
    <Txt tone="muted">LifeTrack schedules up to 14 days ahead and renews when you reopen it. Force-stop, battery restrictions, Do Not Disturb or a disabled channel can prevent delivery. Reopen LifeTrack after changing Android settings or restarting.</Txt>
    {(reminderError || Boolean(status?.errors)) && <Txt tone="warning">Some reminders could not sync. Recheck notification settings and retry.</Txt>}
    {status && !status.allowed && status.canAskAgain && <Button label="Allow notifications" disabled={busy} onPress={() => void run(async () => {
      await requestPermission();
      refresh();
    })} />}
    <Button label="Open system settings" onPress={() => void run(async () => { await Linking.openSettings(); })} />
    <Button label="Recheck reminders" onPress={refresh} />
    <Button label="Schedule test alert (15 seconds)" disabled={!status?.allowed || status.blocked.has('schedule')} busy={busy} onPress={() => void run(async () => { await scheduleTest(); })} />
    <Failure error={error} />
  </Card>;
}
