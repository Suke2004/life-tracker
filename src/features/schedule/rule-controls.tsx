import { View } from 'react-native';
import { Button, Choices, styles, Txt } from '../../components/ui';
import { weekdayOptions, type RuleInput } from '../../services/schedule-model';

export function Weekdays({ mask, onChange }: { mask: number; onChange: (mask: number) => void }) {
  return <View style={styles.wrap}>{weekdayOptions.map((label, index) => {
    const bit = 1 << index;
    return <Button key={label} label={label} selected={Boolean(mask & bit)} onPress={() => onChange(mask ^ bit)} />;
  })}</View>;
}

export function Frequency({ value, mask, onChange, onMask }: {
  value: RuleInput['frequency']; mask: number; onChange: (value: RuleInput['frequency']) => void; onMask: (mask: number) => void;
}) {
  return <>
    <Txt>Repeat</Txt>
    <Choices options={[{ key: 'once', label: 'Once' }, { key: 'daily', label: 'Daily' }, { key: 'weekly', label: 'Selected days' }]} value={value} onChange={onChange} />
    {value === 'weekly' && <Weekdays mask={mask} onChange={onMask} />}
  </>;
}

export function ReminderChoice({ value, onChange }: { value: 0 | 1; onChange: (value: 0 | 1) => void }) {
  return <><Txt>Local notification</Txt><Choices options={[{ key: 'on', label: 'Reminder on' }, { key: 'off', label: 'Reminder off' }]}
    value={value ? 'on' : 'off'} onChange={key => onChange(key === 'on' ? 1 : 0)} /></>;
}
