import { useState } from 'react';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';
import { dayOf, timeOf, parseLocal } from '../domain/time';
import { Button, Txt } from './ui';

export function DateField({ label, date, time, onDate, onTime, max }: {
  label: string; date: string; time?: string; onDate: (date: string) => void; onTime?: (time: string) => void; max?: Date;
}) {
  const [picker, setPicker] = useState<'date' | 'time'>();
  const value = new Date(parseLocal(date, time ?? '12:00'));
  function update(selected: Date, mode: 'date' | 'time') {
    if (mode === 'date') onDate(dayOf(selected.getTime()));
    else onTime?.(timeOf(selected.getTime()));
  }
  function show(mode: 'date' | 'time') {
    if (Platform.OS !== 'android') { setPicker(mode); return; }
    DateTimePickerAndroid.open({ value, mode, is24Hour: true, maximumDate: mode === 'date' ? max : undefined,
      onChange: (event, selected) => { if (event.type === 'set' && selected) update(selected, mode); } });
  }
  return <View style={{ gap: 6 }}>
    <Txt style={{ fontSize: 14, fontWeight: '600' }}>{label}</Txt>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Button label={label + ' date · ' + date} onPress={() => show('date')} />
      {time !== undefined && <Button label={label + ' time · ' + time} onPress={() => show('time')} />}
    </View>
    {picker && Platform.OS === 'ios' && <View>
      <DateTimePicker value={value} mode={picker} is24Hour maximumDate={picker === 'date' ? max : undefined}
        onChange={(_, selected) => { if (selected) update(selected, picker); }} />
      <Button label="Done" onPress={() => setPicker(undefined)} />
    </View>}
  </View>;
}
