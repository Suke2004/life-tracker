import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, AppState, useColorScheme } from 'react-native';
import { openDatabase } from '../db/client';
import type { Database } from '../db/types';
import { defaults, readDeviceLock, readSettings, type Settings } from '../services/settings';
import { getTheme, type Theme } from '../theme/theme';
import { useReminders } from './use-reminders';
import { cleanOldExports } from '../services/files';
import type { ReminderStatus } from '../services/native-notifications';

type Runtime = {
  db: Database | null;
  settings: Settings;
  theme: Theme;
  reduceMotion: boolean;
  deviceLock: boolean;
  revision: number;
  refresh: () => void;
  refreshData: () => void;
  reload: () => Promise<void>;
  failed: boolean;
  reminders?: ReminderStatus;
  reminderError: boolean;
};
const Context = createContext<Runtime | null>(null);

export function RuntimeProvider({ children }: PropsWithChildren) {
  const [db, setDb] = useState<Database | null>(null);
  const [settings, setSettings] = useState(defaults);
  const [deviceLock, setDeviceLock] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(true);
  const [revision, setRevision] = useState(0);
  const [scheduleRevision, setScheduleRevision] = useState(0);
  const refreshViews = useCallback(() => setRevision(value => value + 1), []);
  const reminderState = useReminders(db, scheduleRevision, refreshViews);
  const [failed, setFailed] = useState(false);
  const system = useColorScheme();
  const isDark = (settings.theme === 'system' ? system : settings.theme) === 'dark';
  const theme = useMemo(() => getTheme(settings.palette, isDark), [settings.palette, isDark]);

  const refresh = useCallback(() => { refreshViews(); setScheduleRevision(value => value + 1); }, [refreshViews]);
  const reload = useCallback(async () => {
    try {
      const connection = await openDatabase();
      const [preferences, lock] = await Promise.all([readSettings(connection), readDeviceLock(connection)]);
      setSettings(preferences);
      setDeviceLock(lock);
      setDb(connection);
      setFailed(false);
      refresh();
    } catch { setFailed(true); }
  }, [refresh]);

  useEffect(() => {
    cleanOldExports();
    void reload();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refreshViews(); }, 60_000);
    return () => { listener.remove(); clearInterval(timer); };
  }, [refresh, refreshViews, reload]);

  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => { if (current) setSystemReducedMotion(enabled); }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReducedMotion);
    return () => { current = false; listener.remove(); };
  }, []);

  return <Context.Provider value={{ db, settings, theme, reduceMotion: systemReducedMotion || settings.motion === 'off',
    deviceLock, revision, refresh, refreshData: refreshViews, reload, failed, ...reminderState }}>{children}</Context.Provider>;
}

export function useRuntime() {
  const context = useContext(Context);
  if (!context) throw new Error('Missing LifeTrack runtime.');
  return context;
}

export function useQuery<T>(query: (db: Database) => Promise<T>, key = '', { enabled = true, refreshOnRevision = true } = {}) {
  const { db, revision } = useRuntime();
  const update = refreshOnRevision ? revision : 0;
  const [result, setResult] = useState<{ key: string; data: T }>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!db || !enabled) return;
    let active = true;
    setError(false);
    query(db).then(value => { if (active) setResult({ key, data: value }); }, () => { if (active) setError(true); });
    return () => { active = false; };
  // Query identity is bound to the caller's key and the database revision.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, update, key, retry, enabled]);
  return { data: result?.key === key ? result.data : undefined, error, retry: () => setRetry(value => value + 1) };
}
