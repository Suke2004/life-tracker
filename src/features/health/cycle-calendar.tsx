import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Icon, IconButton, State, Txt } from '../../components/ui';
import { dayOf, dayOfWeek, shiftMonth } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { cycleMonth, describeDay, monthDays } from '../../services/wellness';
import type { CycleEstimate } from '../../services/cycle-estimate';
import { typography } from '../../theme/theme';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CycleCalendar({ estimate = null }: { estimate?: CycleEstimate | null }) {
  const router = useRouter();
  const { theme } = useRuntime();
  const today = dayOf();
  const thisMonth = today.slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>();
  const lastMonth = estimate && estimate.latest >= today ? estimate.latest.slice(0, 7) : thisMonth;
  const month = selectedMonth && selectedMonth <= lastMonth ? selectedMonth : thisMonth;
  const days = useMemo(() => monthDays(month), [month]);
  const slots = [...Array<string | null>(dayOfWeek(days[0]) - 1).fill(null), ...days];
  const query = useQuery(db => cycleMonth(db, month), month);
  const calendar = query.data;
  return <Card>
    <View style={styles.calendarBar}>
      <IconButton name="chevron-back" label="Previous month" disabled={month <= '1900-01'} onPress={() => setSelectedMonth(shiftMonth(month, -1))} />
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.monthTitle, { color: theme.ink }]}>
        {describeDay(days[0], { month: 'long', year: 'numeric' })}
      </Text>
      <IconButton name="chevron-forward" label="Next month" disabled={month >= lastMonth} onPress={() => setSelectedMonth(shiftMonth(month, 1))} />
    </View>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {calendar && <>
      <View style={styles.grid}>
        {weekdays.map(day => <View key={day} style={styles.cell}>
          <Txt tone="muted" style={{ fontSize: 11 }}>{day}</Txt>
        </View>)}
        {slots.map((date, index) => {
          if (!date) return <View style={styles.cell} key={'empty-' + index} />;
          const details = calendar.details.get(date);
          const period = date <= today && (details?.flow === 'light' || details?.flow === 'medium' || details?.flow === 'heavy' ||
            calendar.periods.some(item => item.start_date <= date && (item.end_date === null || item.end_date >= date)));
          const predicted = !period && estimate && date >= today && date >= estimate.earliest && date <= estimate.latest;
          const dateLabel = [describeDay(date, { weekday: 'long', month: 'long', day: 'numeric' }), date === today ? 'today' : '',
            period ? 'period day' : '', predicted ? date === estimate.date ? 'estimated period start' : 'estimated period window' : '',
            details ? 'cycle details logged' : ''].filter(Boolean).join(', ');
          const content = <>
            <Txt tone={period ? 'cycleInk' : date > today && !predicted ? 'muted' : 'ink'} style={{ fontFamily: typography.strong, fontSize: 14, lineHeight: 20 }}>{Number(date.slice(-2))}</Txt>
            <View style={{ height: 11 }}>{details ? <Icon name="ellipse" size={6} color={period ? theme.cycleInk : theme.primary} />
              : predicted && date === estimate.date ? <Icon name="remove" size={14} color={theme.cycleInk} /> : null}</View>
          </>;
          return <View style={styles.cell} key={date}>
            {date > today ? <View accessible accessibilityLabel={dateLabel} style={[styles.date, predicted && styles.estimate,
              { borderColor: predicted ? theme.cycleInk : 'transparent' }]}>{content}</View> :
            <Pressable accessibilityRole="button" accessibilityLabel={dateLabel}
              onPress={() => router.push({ pathname: '/wellness/edit', params: { date, focus: 'cycle' } })}
              style={({ pressed }) => [styles.date, predicted && styles.estimate, {
                backgroundColor: period ? theme.cycle : pressed || date === today ? theme.tint : 'transparent',
                borderColor: date === today ? theme.primary : predicted ? theme.cycleInk : 'transparent',
              }]}>{content}</Pressable>}
          </View>;
        })}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={[styles.swatch, { backgroundColor: theme.cycle, borderColor: theme.cycleInk }]} />
          <Txt tone="muted" style={styles.legendText}>Period day</Txt></View>
        <View style={styles.legendItem}><Icon name="ellipse" size={6} color={theme.primary} />
          <Txt tone="muted" style={styles.legendText}>Cycle details saved</Txt></View>
        {estimate && estimate.latest >= today && <View style={styles.legendItem}>
          <View style={[styles.swatch, styles.estimate, { borderColor: theme.cycleInk }]} />
          <Txt tone="muted" style={styles.legendText}>Estimated window</Txt></View>}
      </View>
      <Txt tone="muted" style={styles.legendText}>Tap a past date or today to log flow, pain or symptoms.</Txt>
    </>}
  </Card>;
}

const styles = StyleSheet.create({
  calendarBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  monthTitle: { flexShrink: 1, fontFamily: typography.strong, fontSize: 18, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285%', paddingHorizontal: 1, paddingVertical: 1, alignItems: 'center' },
  date: { alignSelf: 'stretch', borderRadius: 12, borderWidth: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  estimate: { borderStyle: 'dashed' },
  legendText: { fontSize: 13, lineHeight: 18 },
});
