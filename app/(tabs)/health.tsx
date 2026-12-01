import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Choices, Screen } from '../../src/components/ui';
import { PeriodView, SleepView, WaterView } from '../../src/features/health/log-views';

import { MedicineView } from '../../src/features/schedule/medicine-view';

const modes = [{ key: 'water', label: 'Water' }, { key: 'medicine', label: 'Medicines' }, { key: 'sleep', label: 'Sleep' }, { key: 'period', label: 'Periods' }] as const;
type Mode = (typeof modes)[number]['key'];

export default function Health() {
  const { view } = useLocalSearchParams<{ view?: Mode }>();
  return <HealthView key={view} initial={modes.some(item => item.key === view) ? view! : 'water'} />;
}

function HealthView({ initial }: { initial: Mode }) {
  const [view, setView] = useState(initial);
  return <Screen title="Health">
    <Choices options={modes} value={view} onChange={setView} />
    {view === 'water' && <WaterView />}
    {view === 'medicine' && <MedicineView />}
    {view === 'sleep' && <SleepView />}
    {view === 'period' && <PeriodView />}
  </Screen>;
}
