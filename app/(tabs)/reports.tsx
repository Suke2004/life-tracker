import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, confirm, Failure, Row, Screen, Section, State, styles, Txt, useAction } from '../../src/components/ui';
import { inr } from '../../src/domain/money';
import { dayOf, duration, shiftMonth } from '../../src/domain/time';
import { useQuery, useRuntime } from '../../src/hooks/runtime';
import { exportMonth, monthReport } from '../../src/services/reports';
import { shareText } from '../../src/services/files';
import { ExpenseChart } from '../../src/features/reports/expense-chart';

export default function Reports() {
  const { db } = useRuntime();
  const current = dayOf().slice(0, 7);
  const [month, setMonth] = useState(current);
  const [daily, setDaily] = useState(false);
  const monthName = new Date(month + '-01T12:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const query = useQuery(connection => monthReport(connection, month), month);
  const { run, busy, error } = useAction();
  const report = query.data;
  return <Screen title="Reports">
    <Section>{monthName}</Section>
    <View style={styles.wrap}>
      <Button label="Previous month" disabled={month <= '1900-01' || busy} onPress={() => setMonth(shiftMonth(month, -1))} />
      <Button label="Next month" disabled={month >= current || busy} onPress={() => setMonth(shiftMonth(month, 1))} />
      {month !== current && <Button label="This month" disabled={busy} onPress={() => setMonth(current)} />}
    </View>
    <State loading={!report} error={query.error} retry={query.retry} />
    {report && <>
      <Card>
        <Section>{report.partial ? 'Month to date' : 'Month summary'}</Section>
        <Row title="Opening balance" value={inr(report.opening)} />
        <Row title="Income" value={inr(report.income)} />
        <Row title="Expenses" value={inr(report.expense)} />
        <Row title="Net cash flow" value={inr(report.net)} />
        <Row title="New-account openings" value={inr(report.adjustment)} />
        <Row title={report.partial ? 'Current closing balance' : 'Closing balance'} value={inr(report.closing)} />
      </Card>
      {report.previous && <Card>
        <Section>Previous full month · {shiftMonth(month, -1)}</Section>
        <Row title="Income" value={inr(report.previous.income)} />
        <Row title="Expenses" value={inr(report.previous.expense)} />
      </Card>}
      <Card>
        <Section>Expenses by category</Section>
        {report.categories.length ? report.categories.map(category => <Row key={category.id} title={category.name}
          detail={Math.round(category.amount / report.expense * 100) + '% of expenses'} value={inr(category.amount)} />) : <Txt tone="muted">No expenses in this month.</Txt>}
      </Card>
      <Card>
        <Section>Daily spending</Section>
        <ExpenseChart rows={report.daily} />
        <Button label={daily ? 'Hide daily amounts' : 'Show daily amounts'} onPress={() => setDaily(!daily)} />
        {daily && report.daily.map(row => <Row key={row.day} title={row.day} value={inr(row.amount)} />)}
      </Card>
      <Card>
        <Section>Sleep</Section>
        <Txt>{report.sleep === null ? 'No sleep logged in this month.' : duration(report.sleep) + ' average across ' + report.sleepDays + ' logged wake dates'}</Txt>
      </Card>
      <Failure error={error} />
      <Button label="Export expense CSV" primary busy={busy} onPress={() => confirm('Share expense CSV?',
        'The file is readable and may contain private financial details.', () => void run(async () => {
          if (db) await shareText(await exportMonth(db, month), month + '-expenses.csv', 'text/csv');
        }), 'Continue')} />
    </>}
  </Screen>;
}
