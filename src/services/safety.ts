import { z } from 'zod';
import type { Database, Sql } from '../db/types';
import { instant, title, uuid } from '../domain/input';
import type { Settings } from './settings';

export const CONTACT_LIMIT = 12;
export const checkInDurations = [15, 30, 60, 120, 240] as const;
const contactInput = z.object({ name: title, phone: z.string().regex(/^\+?[0-9]{6,15}$/, 'Enter a valid phone number with at least 6 digits.') });
export const contactSchema = contactInput.extend({ id: uuid, created_at: instant, updated_at: instant });
export type TrustedContact = z.infer<typeof contactSchema>;
export type CheckIn = { due_at: number; label: string | null };

export function emergencyNumber(settings: Settings) {
  return settings.emergencyRegion === 'india' ? '112' : settings.emergencyNumber;
}

export function contacts(db: Sql) {
  return db.getAllAsync<TrustedContact>('SELECT * FROM trusted_contacts ORDER BY name COLLATE NOCASE,id LIMIT ?', CONTACT_LIMIT);
}

export function getContact(db: Sql, id: string) {
  return db.getFirstAsync<TrustedContact>('SELECT * FROM trusted_contacts WHERE id=?', id);
}

export function deleteContact(db: Sql, id: string) {
  return db.runAsync('DELETE FROM trusted_contacts WHERE id=?', id);
}

export async function saveContact(db: Database, id: string, name: string, phone: string, now: number, editing: boolean) {
  const row = contactInput.parse({ name, phone: phone.replace(/[\s().-]/g, '') });
  return db.atomic(async tx => {
    if (await tx.getFirstAsync('SELECT id FROM trusted_contacts WHERE phone=? AND id<>?', row.phone, id)) {
      throw new Error('A trusted contact already uses this number.');
    }
    if (editing) {
      const result = await tx.runAsync('UPDATE trusted_contacts SET name=?, phone=?, updated_at=? WHERE id=?', row.name, row.phone, now, id);
      if (!result.changes) throw new Error('This contact was removed.');
    } else {
      const count = await tx.getFirstAsync<{ total: number }>('SELECT count(*) AS total FROM trusted_contacts');
      if ((count?.total ?? 0) >= CONTACT_LIMIT) throw new Error(`You can save up to ${CONTACT_LIMIT} trusted contacts.`);
      await tx.runAsync('INSERT INTO trusted_contacts VALUES(?,?,?,?,?)', id, row.name, row.phone, now, now);
    }
  });
}

export function currentCheckIn(db: Sql) {
  return db.getFirstAsync<CheckIn>('SELECT due_at,label FROM safety_check_in WHERE id=1');
}

export async function startCheckIn(db: Sql, minutes: number, label: string, now: number) {
  if (!checkInDurations.some(duration => duration === minutes)) throw new Error('Choose a check-in time.');
  const optionalLabel = z.string().trim().max(80).parse(label) || null;
  const result = await db.runAsync('INSERT INTO safety_check_in VALUES(1,?,?) ON CONFLICT(id) DO NOTHING', now + minutes * 60000, optionalLabel);
  if (!result.changes) throw new Error('Finish or cancel the current check-in first.');
}

export function endCheckIn(db: Sql, dueAt: number) {
  return db.runAsync('DELETE FROM safety_check_in WHERE id=1 AND due_at=?', dueAt);
}
