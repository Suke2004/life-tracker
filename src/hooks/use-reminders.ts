import { useEffect, useState } from 'react';
import type { Database } from '../db/types';
import { reconcile, type ReminderStatus } from '../services/native-notifications';

export function useReminders(db: Database | null, revision: number, refreshViews: () => void) {
  const [reminders, setReminders] = useState<ReminderStatus>();
  const [reminderError, setReminderError] = useState(false);
  useEffect(() => {
    if (!db) return;
    let active = true;
    void reconcile(db).then(status => {
      if (!active) return;
      setReminders(status);
      setReminderError(false);
      refreshViews();
    }, () => {
      if (!active) return;
      setReminderError(true);
      refreshViews();
    });
    return () => { active = false; };
  }, [db, revision, refreshViews]);
  return { reminders, reminderError };
}
