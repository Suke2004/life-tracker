import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { uuid } from '../../domain/input';
import { useRuntime } from '../../hooks/runtime';

export function NotificationLinks() {
  const router = useRouter();
  const seen = useRef<string | null>(null);
  const { settings } = useRuntime();
  useEffect(() => {
    if (!settings.onboarded) return;
    function open(response: Notifications.NotificationResponse | null) {
      if (!response) return;
      const job = response.notification.request;
      const key = job.identifier + ':' + response.notification.date;
      if (seen.current === key) return;
      seen.current = key;
      Notifications.clearLastNotificationResponse();
      const { target, occurrenceId } = job.content.data ?? {};
      if (target === 'occurrence' && uuid.safeParse(occurrenceId).success && typeof occurrenceId === 'string') {
        router.push({ pathname: '/occurrence/[id]', params: { id: occurrenceId } });
      } else if (target === 'water' || target === 'sleep') {
        router.navigate({ pathname: '/health', params: { view: target } });
      } else if (target === 'settings') router.push('/settings');
      else router.navigate('/');
    }
    open(Notifications.getLastNotificationResponse());
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    return () => listener.remove();
  }, [router, settings.onboarded]);
  return null;
}
