import { randomUUID } from 'node:crypto';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { TransactionForm } from '../../src/features/finance/transaction-form';
import { WaterButtons } from '../../src/features/health/log-views';
import { DueList } from '../../src/features/schedule/due-list';
import { light } from '../../src/theme/theme';
import { defaults } from '../../src/services/settings';
import { useRuntime, useQuery } from '../../src/hooks/runtime';
import { saveWater } from '../../src/services/health';
import { ledger } from '../../src/services/ledger';

const mockBack = jest.fn();
const mockRefresh = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, push: jest.fn() }) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('../../src/components/date-field', () => ({ DateField: () => null }));
jest.mock('../../src/hooks/runtime', () => ({ useRuntime: jest.fn(), useQuery: jest.fn() }));
jest.mock('../../src/services/ledger', () => ({ ...jest.requireActual('../../src/services/ledger'), ledger: jest.fn() }));
jest.mock('../../src/services/health', () => ({ saveWater: jest.fn() }));

const bank = randomUUID();
const mockCreate = jest.fn();
const money = {
  accounts: [{ id: bank, name: 'Bank', balance_paise: 100000, archived_at: null }],
  categories: [{ id: 'expense-other', kind: 'expense', name: 'Other', archived_at: null }],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRuntime as jest.Mock).mockReturnValue({ db: {}, refresh: mockRefresh, settings: defaults, theme: light });
  (useQuery as jest.Mock).mockReturnValue({ data: money });
  (ledger as jest.Mock).mockReturnValue({ create: mockCreate });
});

test('A12: validates a blank amount and gives the field an accessible label', async () => {
  await render(<TransactionForm initial="expense" />);
  expect(screen.getByLabelText('Amount (₹)')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save transaction' }));
  expect(screen.getByText('Enter an INR amount with up to two decimal places.')).toBeTruthy();
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(mockCreate).not.toHaveBeenCalled();
});

test('A12: a pending save disables the action and posts only once', async () => {
  let release = () => {};
  mockCreate.mockImplementation(() => new Promise<void>(resolve => { release = resolve; }));
  await render(<TransactionForm initial="expense" />);
  await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '12.50');
  await fireEvent.changeText(screen.getByLabelText('Reason'), 'Lunch');
  const save = screen.getByRole('button', { name: 'Save transaction' });
  await fireEvent.press(save);
  expect(screen.getByRole('button', { name: 'Saving…' }).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Saving…' }));
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(mockCreate.mock.calls[0][0].amount_paise).toBe(1250);
  release();
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

test('A03: quick add reports a successful water write and refreshes the views', async () => {
  (saveWater as jest.Mock).mockResolvedValue(undefined);
  await render(<WaterButtons />);
  await fireEvent.press(screen.getByRole('button', { name: '250 ml' }));
  await screen.findByText('250 ml saved.');
  expect(saveWater).toHaveBeenCalledWith(expect.any(Object), expect.any(String),
    expect.objectContaining({ volume_ml: 250 }), expect.any(Number));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

test('A09: denied notifications leave the due list and view filters usable', async () => {
  (useQuery as jest.Mock).mockReturnValue({ data: [] });
  (useRuntime as jest.Mock).mockReturnValue({ settings: defaults, theme: light, reminders: { allowed: false } });
  await render(<DueList kind="task" />);
  expect(screen.getByText('Notifications are off. Due items are still available here.')).toBeTruthy();
  expect(screen.getByText('No items due today.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Overdue' }));
  expect(screen.getByText('No overdue items.')).toBeTruthy();
});
