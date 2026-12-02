import { useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Card, confirm, Failure, Field, Screen, State, Txt, useAction } from '../src/components/ui';
import { uuid } from '../src/domain/input';
import { useQuery, useRuntime } from '../src/hooks/runtime';
import { deleteContact, getContact, saveContact, type TrustedContact } from '../src/services/safety';
import { useFeedback } from '../src/components/feedback';

export default function ContactRoute() {
  const { id: requested } = useLocalSearchParams<{ id?: string }>();
  const { settings } = useRuntime();
  const id = uuid.safeParse(requested).data;
  const query = useQuery(db => id ? getContact(db, id) : Promise.resolve(null), id, { enabled: settings.onboarded && Boolean(id), refreshOnRevision: false });
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  if (requested !== undefined && !id) return <Redirect href="/safety" />;
  return <Screen title={id ? 'Edit contact' : 'Add trusted contact'} modal tone="mint" art="contact">
    {id && <State loading={query.data === undefined} error={query.error} retry={query.retry} />}
    {id && query.data === null && <Txt tone="muted">This contact has been removed.</Txt>}
    {(!id || query.data) && <ContactForm key={id ?? 'new'} contact={query.data ?? undefined} />}
  </Screen>;
}

function ContactForm({ contact }: { contact?: TrustedContact }) {
  const router = useRouter();
  const { db, refreshData } = useRuntime();
  const feedback = useFeedback();
  const [id] = useState(() => contact?.id ?? randomUUID());
  const [name, setName] = useState(contact?.name ?? '');
  const [phone, setPhone] = useState(contact?.phone ?? '');
  const { run, busy, error } = useAction();
  function leave() { refreshData(); if (router.canGoBack()) router.back(); else router.replace('/safety'); }
  return <>
    <Card tone="mint">
      <Field label="Name" value={name} onChangeText={setName} maxLength={120} />
      <Field label="Phone number" value={phone} onChangeText={setPhone} maxLength={32} keyboardType="phone-pad" placeholder="+91…" />
      <Txt tone="muted">Include the country code for international numbers.</Txt>
    </Card>
    <Failure error={error} />
    <Button label="Save contact" icon="checkmark-outline" primary tone="mint" busy={busy} onPress={() => void run(async () => {
      if (!db) return;
      await saveContact(db, id, name, phone, Date.now(), Boolean(contact));
      feedback('contact', contact ? 'Contact updated.' : 'Contact saved.');
      leave();
    })} />
    {contact && <Button label="Remove contact" danger disabled={busy} onPress={() => confirm('Remove trusted contact?',
      'This will remove the number from LifeTrack.', () => void run(async () => {
        if (!db) return;
        await deleteContact(db, id);
        feedback('remove', 'Contact removed.');
        leave();
      }), 'Remove', true)} />}
  </>;
}
