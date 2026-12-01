import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { openDatabase } from '../db/client';
import type { Database } from '../db/types';
import { defaults, readSettings, type Settings } from '../services/settings';
import { dark, light } from '../theme/theme';

type Runtime = {
  db: Database | null;
  settings: Settings;
  theme: typeof light;
  revision: number;
  refresh: () => void;
  reload: () => Promise<void>;
  failed: boolean;
};
const Context = createContext<Runtime | null>(null);

export function RuntimeProvider({ children }: PropsWithChildren) {
  const [db, setDb] = useState<Database | null>(null);
  const [settings, setSettings] = useState(defaults);
  const [revision, setRevision] = useState(0);
  const [failed, setFailed] = useState(false);
  const system = useColorScheme();
  const theme = (settings.theme === 'system' ? system : settings.theme) === 'dark' ? dark : light;

  function refresh() { setRevision(value => value + 1); }
  async function reload() {
    try {
      const connection = await openDatabase();
      setSettings(await readSettings(connection));
      setDb(connection);
      setFailed(false);
      refresh();
    } catch { setFailed(true); }
  }

  useEffect(() => {
    void reload();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 60_000);
    return () => { listener.remove(); clearInterval(timer); };
  }, []);

  return <Context.Provider value={{ db, settings, theme, revision, refresh, reload, failed }}>{children}</Context.Provider>;
}

export function useRuntime() {
  const context = useContext(Context);
  if (!context) throw new Error('Missing LifeTrack runtime.');
  return context;
}

export function useQuery<T>(query: (db: Database) => Promise<T>, key = '') {
  const { db, revision } = useRuntime();
  const [data, setData] = useState<T>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!db) return;
    let active = true;
    setError(false);
    query(db).then(value => { if (active) setData(value); }, () => { if (active) setError(true); });
    return () => { active = false; };
  // Query identity is bound to the caller's key and the database revision.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, revision, key, retry]);
  return { data, error, retry: () => setRetry(value => value + 1) };
}
