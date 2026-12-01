import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { randomUUID } from 'expo-crypto';
import { MAX_BACKUP_BYTES, validateBackup } from './backup';

const prefix = 'lifetrack-export-';

export function cleanOldExports() {
  try {
    const cutoff = Date.now() - 24 * 3600000;
    for (const file of Paths.cache.list()) {
      if (file instanceof File && file.name.startsWith(prefix) && (file.modificationTime ?? 0) < cutoff) file.delete();
    }
  } catch { /* Cache maintenance is best effort. */ }
}

export async function shareText(text: string, name: string, mimeType: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('The system share sheet is unavailable.');
  const file = new File(Paths.cache, prefix + randomUUID().slice(0, 8) + '-' + name);
  file.create();
  try {
    file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Share LifeTrack export' });
  } finally {
    // Some Android share targets open the URI after the chooser returns.
    // The startup sweep removes successful exports after 24 hours.
    cleanOldExports();
  }
}

export async function selectBackup() {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'],
    multiple: false, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    const size = asset.size ?? file.size;
    if (!size || size > MAX_BACKUP_BYTES) throw new Error('Choose a nonempty LifeTrack backup under 10 MB.');
    return validateBackup(await file.text(), size);
  } finally {
    if (file.uri.startsWith(Paths.cache.uri) && file.exists) {
      try { file.delete(); } catch { /* The operating system can reclaim its cache. */ }
    }
  }
}
