import { Screen } from '../src/components/ui';
import { BackupControls } from '../src/features/backup/backup-controls';

export default function RestoreRoute() {
  return <Screen title="Restore backup" modal><BackupControls restoreOnly /></Screen>;
}
