import { z } from 'zod';
import { MAX_PAISE } from './money';
import { validDay, validTime } from './time';

export const uuid = z.string().uuid();
export const title = z.string().trim().min(1, 'Enter a name or description.').max(120);
export const noteText = z.string().max(1000).nullable();
export const instant = z.number().int().min(Date.UTC(1900, 0, 1)).max(Date.UTC(2200, 0, 1));
export const dayInput = z.string().refine(validDay, 'Enter a valid date.');
export const timeInput = z.string().refine(validTime, 'Enter a valid time.');
export const signedPaise = z.number().int().min(-MAX_PAISE).max(MAX_PAISE);
export const positivePaise = z.number().int().min(1).max(MAX_PAISE);
export const binary = z.union([z.literal(0), z.literal(1)]);

export function message(error: unknown) {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? 'Check your entries.';
  if (error instanceof Error && error.name === 'Error' && !/sqlite|constraint|exception|database|native/i.test(error.message)) return error.message;
  return 'LifeTrack could not finish this action. Try again.';
}
