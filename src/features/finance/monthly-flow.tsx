import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon, IconButton, Row, Section, State, Txt } from '../../components/ui';
import { inr } from '../../domain/money';
import { dayOf, shiftMonth } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { monthFlowSummary } from '../../services/reports';
import { describeDay } from '../../services/wellness';
import { typography } from '../../theme/theme';

export const describeMonth = (month: string) => describeDay(month + '-01', { month: 'long', year: 'numeric' });

export function MonthlyFlow({ month, onMonth, onHistory }: {
  month: string; onMonth: (month: string) => void; onHistory: (category?: string) => void;
}) {
  const { theme } = useRuntime();
  const summary = useQuery(db => monthFlowSummary(db, month), month);
  const flow = summary.data;
  return <Card>
    <Section>Monthly cash flow</Section>
    <View style={styles.month}>
      <IconButton label="Previous month" name="chevron-back" disabled={month <= '1900-01'} onPress={() => onMonth(shiftMonth(month, -1))} />
      <Text accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center', color: theme.ink, fontFamily: typography.strong }}>{describeMonth(month)}</Text>
      <IconButton label="Next month" name="chevron-forward" disabled={month >= dayOf().slice(0, 7)} onPress={() => onMonth(shiftMonth(month, 1))} />
    </View>
    <State loading={!flow} error={summary.error} retry={summary.retry} />
    {flow && <>
      <View style={styles.stats}>
        <View style={[styles.stat, { backgroundColor: theme.tint }]}>
          <Icon name="arrow-down-outline" color={theme.success} size={18} /><Txt>Income</Txt><Txt tone="success">{inr(flow.income)}</Txt>
        </View>
        <View style={[styles.stat, { backgroundColor: theme.cycle }]}>
          <Icon name="arrow-up-outline" color={theme.cycleInk} size={18} /><Txt>Spent</Txt><Txt tone="cycleInk">{inr(flow.expense)}</Txt>
        </View>
      </View>
      <Row title="Net cash flow" detail="Income minus spending" value={inr(flow.net)} />
      {flow.categories.length > 0 ? <>
        <Section>Top spending categories</Section>
        {flow.categories.slice(0, 3).map(category => <Row key={category.id} title={category.name}
          detail={Math.round(category.amount / flow.expense * 100) + '% of spending'} value={inr(category.amount)}
          icon="receipt-outline" tone="rose" onPress={() => onHistory(category.id)} />)}
      </> : <Txt tone="muted">No spending logged for this month.</Txt>}
      <Button label="View month’s activity" icon="list-outline" onPress={() => onHistory()} />
    </>}
  </Card>;
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', alignItems: 'center' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: 128, flexGrow: 1, padding: 12, borderRadius: 14, gap: 2 },
});
