import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Button, Card, confirm, Failure, Row, Section, Txt, useAction } from '../../components/ui';
import { useRuntime } from '../../hooks/runtime';
import { clearUserData, exportBackup, restoreBackup, type ValidatedBackup } from '../../services/backup';
import { selectBackup, shareText } from '../../services/files';
import { resetNotifications } from '../../services/native-notifications';
import type { Database } from '../../db/types';
import { useFeedback } from '../../components/feedback';

async function shareBackup(db: Database) {
  const version = Constants.expoConfig?.version ?? '1.0.0';
  await shareText(await exportBackup(db, version), 'backup.json', 'application/json');
}

export function BackupControls({ restoreOnly = false }: { restoreOnly?: boolean }) {
  const { db, reload } = useRuntime();
  const feedback = useFeedback();
  const router = useRouter();
  const [preview, setPreview] = useState<ValidatedBackup>();
  const { busy, error, run } = useAction();

  const counts = preview ? [
    ['Accounts', preview.accounts.length], ['Transactions', preview.transactions.length],
    ['Water logs', preview.water_logs.length], ['Sleep logs', preview.sleep_logs.length],
    ['Period logs', preview.period_logs.length], ['Medications', preview.medications.length],
    ['Tasks', preview.tasks.length], ['Occurrences', preview.occurrences.length],
    ['Wellness entries', preview.wellness_logs.length], ['Trusted contacts', preview.trusted_contacts.length],
  ] as const : [];

  async function afterReplacement(connection: Database) {
    try { await resetNotifications(connection); }
    catch { Alert.alert('Reminder sync needs attention', 'The records were saved. Reopen LifeTrack to retry notification sync.'); }
    await reload();
    router.dismissTo('/');
  }

  return <>
    {!restoreOnly && <Section>Privacy and backup</Section>}
    <Card>
      <Txt>LifeTrack stores your data on this device. Readable backup files can include health notes, financial records and trusted contacts. An active safety check-in stays on this phone until you complete it, cancel it or replace your data.</Txt>
      {!restoreOnly && <Button label="Share JSON backup" disabled={!db || busy} onPress={() => confirm('Share backup?',
        'Choose a trusted location or recipient for your readable JSON file.',
        () => void run(async () => { if (db) { await shareBackup(db); feedback('backup', 'Backup prepared.'); } }), 'Share')} />}
      <Button label="Choose backup to restore" icon="folder-open-outline" tone="blue" primary={restoreOnly} disabled={!db || busy} onPress={() => void run(async () => {
        setPreview(undefined);
        const data = await selectBackup();
        if (data) { setPreview(data); feedback('backup', 'Backup is ready to review.'); }
      })} />
      {preview && <>
        <Section>Backup preview</Section>
        {counts.map(([label, count]) => <Row key={label} title={label} value={String(count)} />)}
        <Txt tone="warning">Restoring replaces every current LifeTrack record and preference.</Txt>
        {!restoreOnly && <Button label="Back up current data first" disabled={busy} onPress={() => void run(async () => {
          if (db) { await shareBackup(db); feedback('backup', 'Backup prepared.'); }
        })} />}
        <Button label="Replace current data" danger disabled={busy} onPress={() => confirm('Replace all LifeTrack data?',
          'This will replace your current records and settings with the backup shown above.',
          () => void run(async () => {
            if (!db) return;
            await restoreBackup(db, preview);
            setPreview(undefined);
            await afterReplacement(db);
            feedback('backup', 'Backup restored.');
          }), 'Replace', true)} />
        <Button label="Cancel restore" disabled={busy} onPress={() => setPreview(undefined)} />
      </>}
      {!restoreOnly && <Button label="Clear LifeTrack data" danger disabled={busy} onPress={() => confirm('Clear all local records?',
        'Accounts, health logs, tasks and settings will be erased. Share a backup first if you want to keep a copy.',
        () => void run(async () => {
          if (!db) return;
          await clearUserData(db);
          await afterReplacement(db);
          feedback('remove', 'LifeTrack data cleared.');
        }), 'Clear data', true)} />}
      <Failure error={error} />
    </Card>
  </>;
}
