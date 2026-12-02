import { useRouter } from 'expo-router';
import { Button, Failure, Txt, useAction } from '../../components/ui';
import { Fold } from '../../components/scenes';
import { useFeedback } from '../../components/feedback';
import { useRuntime } from '../../hooks/runtime';
import { requestPermission } from '../../services/native-notifications';
import { updateSettings } from '../../services/settings';

export function MoneyReviewSetting() {
  const { db, settings, reload, refresh, reminders } = useRuntime();
  const { run, busy, error } = useAction();
  const router = useRouter();
  const feedback = useFeedback();
  const enabled = settings.weeklyMoneyAlerts;
  const blocked = reminders && (!reminders.allowed || reminders.blocked.has('money'));

  return <Fold label="Weekly money review" hint={enabled ? blocked ? 'Notifications are off in system settings' : 'On' : 'Off'} icon="notifications-outline">
    <Txt tone="muted">Get a Sunday reminder in weeks when you log income or spending.</Txt>
    <Button label={enabled ? 'Turn reminder off' : 'Turn reminder on'} disabled={busy} onPress={() => void run(async () => {
      if (!db) return;
      await updateSettings(db, { weeklyMoneyAlerts: !enabled });
      await reload();
      if (!enabled && reminders?.canAskAgain !== false && !reminders?.allowed) {
        await requestPermission();
        refresh();
      }
      feedback('reminder', enabled ? 'Weekly review turned off.' : 'Weekly review turned on.');
    })} />
    {enabled && blocked && <Button label="Notification settings" onPress={() => router.push({ pathname: '/settings', params: { view: 'routine' } })} />}
    <Failure error={error} />
  </Fold>;
}
