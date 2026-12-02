import { useRouter } from 'expo-router';
import { Button, Card, Row, Section, State } from '../../components/ui';
import { useQuery } from '../../hooks/runtime';
import { listMedicines } from '../../services/schedule';
import { DueList } from './due-list';

export function MedicineView() {
  const router = useRouter();
  const query = useQuery(listMedicines);
  return <>
    <Button label="Add medication" primary tone="mint" icon="medical-outline" onPress={() => router.push('/medicine/edit')} />
    <Section>Doses</Section>
    <DueList kind="medication" />
    <Section>Medication schedules</Section>
    <State loading={!query.data} error={query.error} retry={query.retry} />
    {Boolean(query.data?.length) && <Card>{query.data?.map(medicine => <Row key={medicine.id} title={medicine.name} icon="medical-outline" tone="mint"
      detail={medicine.dose_text} value={medicine.active ? 'Active' : 'Disabled'}
      onPress={() => router.push({ pathname: '/medicine/edit', params: { id: medicine.id } })} />)}</Card>}
  </>;
}
