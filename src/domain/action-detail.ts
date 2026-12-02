export type MoneyPiece = 'coin' | 'note';

export function moneyPieces(paise: number): MoneyPiece[] {
  const rupees = Math.abs(paise) / 100;
  if (rupees < 100) return Array.from({ length: rupees < 20 ? 1 : rupees < 50 ? 2 : 3 }, () => 'coin');
  const notes = rupees < 500 ? 1 : rupees < 1000 ? 2 : rupees < 5000 ? 3 : rupees < 10000 ? 4 : 5;
  return [...Array<MoneyPiece>(notes).fill('note'), ...(rupees % 100 >= 50 ? ['coin' as const] : [])];
}

export function detailCount(value = 1) {
  return Math.max(0, Math.min(5, Math.round(value)));
}
