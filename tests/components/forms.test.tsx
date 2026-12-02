import { randomUUID } from 'node:crypto';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { TransactionForm } from '../../src/features/finance/transaction-form';
import { WaterButtons } from '../../src/features/health/log-views';
import { DueList } from '../../src/features/schedule/due-list';
import { FeedbackProvider } from '../../src/components/feedback';
import { light } from '../../src/theme/theme';
import { defaults } from '../../src/services/settings';
import { useRuntime, useQuery } from '../../src/hooks/runtime';
import { saveWater } from '../../src/services/health';
import { ledger } from '../../src/services/ledger';
import Onboarding from '../../app/onboarding';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockRefresh = jest.fn();
const mockPermission = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, replace: mockReplace, push: jest.fn() }) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
});
jest.mock('../../src/components/date-field', () => ({ DateField: () => null }));
jest.mock('../../src/hooks/runtime', () => ({ useRuntime: jest.fn(), useQuery: jest.fn() }));
jest.mock('../../src/services/ledger', () => ({ ...jest.requireActual('../../src/services/ledger'), ledger: jest.fn() }));
jest.mock('../../src/services/health', () => ({ saveWater: jest.fn() }));
jest.mock('../../src/services/native-notifications', () => ({
  permissionStatus: async () => ({ allowed: false, canAskAgain: true }),
  requestPermission: () => mockPermission(),
}));

const bank = randomUUID();
const mockCreate = jest.fn();
const money = {
  accounts: [{ id: bank, name: 'Bank', balance_paise: 100000, archived_at: null }],
  categories: [{ id: 'expense-other', kind: 'expense', name: 'Other', archived_at: null }],
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRuntime as jest.Mock).mockReturnValue({ db: {}, refresh: mockRefresh, settings: defaults, theme: light, reduceMotion: true });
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
  await render(<FeedbackProvider><TransactionForm initial="expense" /></FeedbackProvider>);
  await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '12.50');
  await fireEvent.changeText(screen.getByLabelText('Reason'), 'Lunch');
  const save = screen.getByRole('button', { name: 'Save transaction' });
  await fireEvent.press(save);
  expect(screen.getByRole('button', { name: 'Saving…' }).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Saving…' }));
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(mockCreate.mock.calls[0][0].amount_paise).toBe(1250);
  expect(screen.queryByText('Expense saved.')).toBeNull();
  release();
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Expense saved.')).toBeTruthy();
});

test('a failed income write reports the error without showing the saved confirmation', async () => {
  mockCreate.mockRejectedValueOnce(new Error('Could not save this entry.'));
  await render(<FeedbackProvider><TransactionForm initial="income" /></FeedbackProvider>);
  await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '20');
  await fireEvent.changeText(screen.getByLabelText('Reason'), 'Allowance');
  await fireEvent.press(screen.getByRole('button', { name: 'Save transaction' }));
  expect(await screen.findByText('Could not save this entry.')).toBeTruthy();
  expect(screen.queryByText('Income saved.')).toBeNull();
  expect(mockBack).not.toHaveBeenCalled();
});

test('the savings shortcut prefills a different source and reports a newly reached level', async () => {
  const savings = randomUUID();
  (useRuntime as jest.Mock).mockReturnValue({ db: {}, refresh: mockRefresh, theme: light, reduceMotion: true,
    settings: { ...defaults, savingsGoal: { accountId: savings, targetPaise: 10000 } } });
  (useQuery as jest.Mock).mockReturnValue({ data: { ...money,
    accounts: [{ id: savings, name: 'Savings', balance_paise: 0, archived_at: null }, ...money.accounts] } });
  mockCreate.mockResolvedValueOnce(randomUUID());
  await render(<FeedbackProvider><TransactionForm initial="transfer" preferredTo={savings} /></FeedbackProvider>);
  await fireEvent.changeText(screen.getByLabelText('Amount (₹)'), '25');
  await fireEvent.press(screen.getByRole('button', { name: 'Save transaction' }));
  expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({
    from_account_id: bank, to_account_id: savings, amount_paise: 2500, kind: 'transfer',
  }), expect.any(String));
  expect(await screen.findByText('Transfer saved. Savings level 2 reached.')).toBeTruthy();
});

test('setup waits until finish to ask for a reminder permission', async () => {
  const write = jest.fn().mockResolvedValue({ changes: 1 });
  const db = { atomic: async (action: (tx: object) => Promise<void>) =>
    action({ getFirstAsync: async () => null, runAsync: write }) };
  (useRuntime as jest.Mock).mockReturnValue({ db, reload: jest.fn(), settings: defaults, theme: light, reduceMotion: true });
  await render(<Onboarding />);
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Period estimate · Off' }));
  expect(mockPermission).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Finish setup' }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  expect(mockPermission).toHaveBeenCalledTimes(1);
  expect(JSON.parse(write.mock.calls[0][1])).toMatchObject({ onboarded: true, cycleAlerts: true, weeklyMoneyAlerts: false });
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
