import { Screen } from '../src/components/ui';
import { BackupControls } from '../src/features/backup/backup-controls';

export default function RestoreRoute() {
  return <Screen title="Restore backup" subtitle="Review a file before replacing your records" modal tone="blue" art="box">
    <BackupControls restoreOnly />
  </Screen>;
}
