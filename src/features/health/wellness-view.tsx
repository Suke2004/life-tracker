import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Empty, Icon, IconButton, Row, Section, State, Txt } from '../../components/ui';
import { DateField } from '../../components/date-field';
import { addDays, dayOf } from '../../domain/time';
import { useQuery, useRuntime } from '../../hooks/runtime';
import { describeDay, moods, recentWellness, wellnessHistory } from '../../services/wellness';
import { typography } from '../../theme/theme';

const PAGE_SIZE = 14;

export function WellnessView() {
  const router = useRouter();
  const { theme } = useRuntime();
  const today = dayOf();
  const [date, setDate] = useState(today);
  const [pages, setPages] = useState<string[]>([]);
  const before = pages.at(-1);
  const query = useQuery(db => wellnessHistory(db, PAGE_SIZE + 1, before), before ?? '');
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const recent = useQuery(db => recentWellness(db, week[0], today), today);
  const recentDays = new Map(recent.data?.map(item => [item.local_date, item]));
  const logged = week.filter(day => recentDays.has(day)).length;
  const open = (value: string) => router.push({ pathname: '/wellness/edit', params: { date: value } });

  return <>
    <Card>
      <Section>Last seven days</Section>
      <State loading={!recent.data} error={recent.error} retry={recent.retry} />
      {recent.data && <>
        <View style={styles.week}>
          {week.map(day => {
            const entry = recentDays.get(day);
            const mood = moods.find(item => item.key === entry?.mood);
            return <View key={day} accessible accessibilityLabel={`${describeDay(day)}, ${mood?.label ?? (entry ? 'check-in saved' : 'no check-in')}`}
              style={[styles.day, { backgroundColor: entry ? theme.tint : theme.canvas }]}>
              <Txt tone="muted" style={{ fontSize: 11, lineHeight: 16 }}>{describeDay(day, { weekday: 'short' }).slice(0, 1)}</Txt>
              <Icon name={mood?.icon ?? (entry ? 'checkmark-outline' : 'remove-outline')} color={entry ? theme.primary : theme.muted} size={19} />
            </View>;
          })}
        </View>
        <Txt tone="muted">{logged} of 7 days logged</Txt>
      </>}
      <Button label="Today’s check-in" primary icon="pencil-outline" onPress={() => open(today)} />
      <DateField label="Check in for another day" date={date} onDate={setDate} max={new Date()} />
      <Button label="Open selected date" onPress={() => open(date)} />
    </Card>
    <Section>Check-in history</Section>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {query.data && (query.data.length || before ? <Card>
      {query.data.slice(0, PAGE_SIZE).map(item => {
        const mood = moods.find(option => option.key === item.mood);
        const detail = item.symptoms.length ? item.symptoms.length + (item.symptoms.length === 1 ? ' symptom logged' : ' symptoms logged') : undefined;
        return <Row key={item.id} title={describeDay(item.local_date, { year: 'numeric', month: 'short', day: 'numeric' })}
          value={mood?.label} detail={detail} icon={mood?.icon ?? 'journal-outline'} onPress={() => open(item.local_date)} />;
      })}
      {(before || query.data.length > PAGE_SIZE) && <View style={styles.pages}>
        <IconButton label="Newer entries" name="chevron-back" disabled={!before} onPress={() => setPages(values => values.slice(0, -1))} />
        <Txt style={{ fontFamily: typography.strong }}>Page {pages.length + 1}</Txt>
        <IconButton label="Older entries" name="chevron-forward" disabled={query.data.length <= PAGE_SIZE}
          onPress={() => { const last = query.data?.[PAGE_SIZE - 1]; if (last) setPages(values => [...values, last.local_date]); }} />
      </View>}
    </Card> : <Empty>Your saved check-ins will appear here.</Empty>)}
  </>;
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, minHeight: 52, borderRadius: 10, justifyContent: 'center', alignItems: 'center', gap: 4 },
  pages: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
