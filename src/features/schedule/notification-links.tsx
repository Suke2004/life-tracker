import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { uuid } from '../../domain/input';
import { dayOf, validDay } from '../../domain/time';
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
      const { target, occurrenceId, reviewWeek } = job.content.data ?? {};
      if (target === 'occurrence' && uuid.safeParse(occurrenceId).success && typeof occurrenceId === 'string') {
        router.push({ pathname: '/occurrence/[id]', params: { id: occurrenceId } });
      } else if (target === 'water' || target === 'sleep' || target === 'period') {
        router.navigate({ pathname: '/health', params: { view: target } });
      } else if (target === 'money') {
        const week = typeof reviewWeek === 'string' && validDay(reviewWeek) && reviewWeek >= '1900-01-01' && reviewWeek <= dayOf() ? reviewWeek : undefined;
        router.navigate({ pathname: '/money', params: { view: 'history', review: key, week } });
      } else if (target === 'settings') router.push({ pathname: '/settings', params: { view: 'routine' } });
      else if (target === 'safety') router.push('/safety');
      else router.navigate('/');
    }
    open(Notifications.getLastNotificationResponse());
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    return () => listener.remove();
  }, [router, settings.onboarded]);
  return null;
}
