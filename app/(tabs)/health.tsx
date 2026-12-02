import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Screen } from '../../src/components/ui';
import { SectionSwap, Tiles } from '../../src/components/scenes';
import { PeriodView, SleepView, WaterView } from '../../src/features/health/log-views';

import { MedicineView } from '../../src/features/schedule/medicine-view';
import { WellnessView } from '../../src/features/health/wellness-view';

const modes = [
  { key: 'wellness', label: 'Wellness', art: 'journal', tone: 'rose' },
  { key: 'period', label: 'Cycle', art: 'calendar', tone: 'rose' },
  { key: 'water', label: 'Water', art: 'water', tone: 'blue' },
  { key: 'sleep', label: 'Sleep', art: 'moon', tone: 'lilac' },
  { key: 'medicine', label: 'Medicines', art: 'pill', tone: 'mint' },
] as const;
type Mode = (typeof modes)[number]['key'];

export default function Health() {
  const { view } = useLocalSearchParams<{ view?: Mode }>();
  return <HealthView key={view} initial={modes.some(item => item.key === view) ? view! : 'wellness'} />;
}

function HealthView({ initial }: { initial: Mode }) {
  const [view, setView] = useState(initial);
  return <Screen title="Health" subtitle="Your trackers" tone="mint" art="bloom">
    <Tiles items={modes} value={view} onChange={setView} />
    <SectionSwap selection={view}>
    {view === 'wellness' && <WellnessView />}
    {view === 'water' && <WaterView />}
    {view === 'medicine' && <MedicineView />}
    {view === 'sleep' && <SleepView />}
    {view === 'period' && <PeriodView />}
    </SectionSwap>
  </Screen>;
}
