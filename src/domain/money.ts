export const MAX_PAISE = 99_999_999_999;

export function parseMoney(text: string, opening = false): number {
  const match = /^(-?)(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match || (!opening && match[1])) throw new Error('Enter an INR amount with up to two decimal places.');
  const unsigned = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  if (!opening && unsigned === 0) throw new Error('Amount must be greater than zero.');
  return match[1] && unsigned ? -unsigned : unsigned;
}

export function decimal(paise: number) {
  if (!Number.isSafeInteger(paise)) throw new Error('Balance is outside the supported range.');
  const absolute = Math.abs(paise);
  return (paise < 0 ? '-' : '') + Math.trunc(absolute / 100) + '.' + String(absolute % 100).padStart(2, '0');
}

export function inr(paise: number) {
  const [whole, fraction] = decimal(Math.abs(paise)).split('.');
  return (paise < 0 ? '−' : '') + '₹' + Number(whole).toLocaleString('en-IN') + '.' + fraction;
}
