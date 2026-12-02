import { useCallback, useRef, useState } from 'react';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Linking, View } from 'react-native';
import { Button, Card, Choices, confirm, Failure, Field, Row, Screen, Section, State, styles, Txt, useAction } from '../src/components/ui';
import { Fold } from '../src/components/scenes';
import { useFeedback } from '../src/components/feedback';
import { describeTime } from '../src/domain/time';
import { draftLocation, draftMessage, openDialer } from '../src/features/safety/phone';
import { useQuery, useRuntime } from '../src/hooks/runtime';
import { dismissSafetyCheckIn, requestPermission } from '../src/services/native-notifications';
import { checkInDurations, contacts, currentCheckIn, emergencyNumber, endCheckIn, startCheckIn, CONTACT_LIMIT, type TrustedContact } from '../src/services/safety';

const times = checkInDurations.map(minutes => ({ key: String(minutes), label: minutes < 60 ? minutes + ' min' : minutes / 60 + ' hr' }));

export default function Safety() {
  const { settings } = useRuntime();
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  return <SafetyTools />;
}

function SafetyTools() {
  const router = useRouter();
  const { db, settings, refresh, reminders, reminderError } = useRuntime();
  const feedback = useFeedback();
  const contactQuery = useQuery(contacts);
  const plan = useQuery(async connection => {
    const current = await currentCheckIn(connection);
    if (!current) return null;
    const native = await connection.getFirstAsync<{ sync_state: string; desired_state: string }>(
      "SELECT sync_state,desired_state FROM notification_jobs WHERE logical_key='safety:check-in' AND trigger_at=?", current.due_at);
    return { ...current, scheduled: native?.sync_state === 'scheduled' && native.desired_state === 'scheduled' };
  });
  const [minutes, setMinutes] = useState('30');
  const [label, setLabel] = useState('');
  const [info, setInfo] = useState('');
  const { busy, error, run } = useAction();
  const phoneAction = useAction();
  const emergencyAction = useAction();
  const locationAction = useAction();
  const [locating, setLocating] = useState(false);
  const location = useRef<AbortController | null>(null);
  useFocusEffect(useCallback(() => () => location.current?.abort(), []));
  const emergency = emergencyNumber(settings);
  const due = Boolean(plan.data && Date.now() >= plan.data.due_at);
  const allowed = Boolean(reminders?.allowed && !reminders.blocked.has('safety'));

  function share(contact: TrustedContact) {
    confirm('Share your location with ' + contact.name + '?',
      'LifeTrack will add one current location to a text draft. Review it in Messages before sending.', () => void locationAction.run(async () => {
        const controller = new AbortController();
        location.current = controller;
        setLocating(true);
        try {
          await draftLocation(contact.phone, controller.signal, () => setLocating(false));
          if (!controller.signal.aborted) feedback('location', 'Location text prepared.');
        }
        catch (error) { if (!controller.signal.aborted) throw error; }
        finally { location.current = null; setLocating(false); }
      }), 'Prepare text');
  }

  function closePlan(confirmed: boolean) {
    const active = plan.data;
    if (!active) return;
    void run(async () => {
      if (!db) return;
      await endCheckIn(db, active.due_at);
      setInfo(confirmed ? 'You checked in.' : 'Check-in canceled.');
      feedback(confirmed ? 'safety' : 'reminder', confirmed ? 'You checked in.' : 'Check-in canceled.');
      refresh();
      await dismissSafetyCheckIn().catch(() => {});
    });
  }

  return <Screen title="Safety tools" modal tone="mint" art="shield">
    <Card tone="mint">
      <Section>Emergency help</Section>
      <Txt>{emergency ? (settings.emergencyRegion === 'india' ? 'Emergency number for India' : 'Your emergency number') : 'Add your local emergency number'}</Txt>
      {emergency && <Button label={'Open dialer for ' + emergency} icon="call-outline" tone="mint" primary disabled={emergencyAction.busy}
        onPress={() => void emergencyAction.run(async () => { await openDialer(emergency); feedback('safety', 'Phone app opened.'); })} />}
      <Button label="Emergency number settings" icon="options-outline" tone="mint"
        onPress={() => router.push({ pathname: '/settings', params: { view: 'safety' } })} />
    </Card>
    <Failure error={emergencyAction.error} />
    <Failure error={phoneAction.error} />
    <Failure error={locationAction.error} />
    {locating && <Button label="Cancel location request" onPress={() => location.current?.abort()} />}
    <Section>Trusted contacts</Section>
    <State loading={!contactQuery.data} error={contactQuery.error} retry={contactQuery.retry} />
    {contactQuery.data && <>
      <Txt tone="muted">Choose someone you trust. Calls and texts open in your phone’s apps.</Txt>
      {contactQuery.data.map(contact => <Fold key={contact.id} label={contact.name} hint={contact.phone} icon="person-outline">
        <View style={styles.wrap}>
          <Button label="Call" tone="mint" icon="call-outline" disabled={phoneAction.busy} onPress={() => void phoneAction.run(async () => {
            await openDialer(contact.phone);
            feedback('contact', 'Phone app opened.');
          })} />
          <Button label="Text" icon="chatbubble-outline" disabled={phoneAction.busy || locationAction.busy}
            onPress={() => void phoneAction.run(async () => {
              await draftMessage(contact.phone, 'Can you check in with me?');
              feedback('contact', 'Text draft prepared.');
            })} />
          <Button label="Share location" icon="location-outline" disabled={phoneAction.busy || locationAction.busy} onPress={() => share(contact)} />
          <Button label="Edit contact" icon="pencil-outline" onPress={() => router.push({ pathname: '/trusted-contact', params: { id: contact.id } })} />
        </View>
      </Fold>)}
      {contactQuery.data.length < CONTACT_LIMIT && <Button label="Add trusted contact" icon="person-add-outline" onPress={() => router.push('/trusted-contact')} />}
    </>}
    <Section>Check-in reminder</Section>
    <Card tone="lilac">
      <Txt tone="muted">Only you receive this reminder. For someone to follow up, arrange it directly with a trusted contact.</Txt>
      <State loading={plan.data === undefined} error={plan.error} retry={plan.retry} />
      {plan.data ? <>
        <Row icon="time-outline" title={due ? 'Check-in is due' : 'Check-in scheduled for'} value={describeTime(plan.data.due_at)} detail={plan.data.label ?? undefined} />
        {!due && <Txt tone={plan.data.scheduled && allowed && !reminderError ? 'success' : 'warning'}>
          {plan.data.scheduled && allowed && !reminderError ? 'Reminder registered on this phone. Delivery can be delayed by system settings.'
            : allowed ? 'Notification pending. If this persists, recheck notifications.' : 'Notifications are off. Check the time here.'}
        </Txt>}
        <Button label="I’m okay" icon="checkmark-outline" primary tone="mint" busy={busy} onPress={() => closePlan(true)} />
        <Button label="Cancel check-in" danger disabled={busy} onPress={() => closePlan(false)} />
      </> : plan.data === null && <>
        <Choices options={times} value={minutes} onChange={setMinutes} />
        <Fold label="Add a note" icon="pencil-outline" active={Boolean(label)}>
          <Field label="What are you checking in for? (optional)" value={label} onChangeText={setLabel} maxLength={80} placeholder="e.g. Getting home" />
        </Fold>
        <Button label="Start check-in" primary tone="lilac" icon="timer-outline" busy={busy} onPress={() => void run(async () => {
          if (!db) return;
          await startCheckIn(db, Number(minutes), label, Date.now());
          setLabel('');
          setInfo('');
          refresh();
          feedback('reminder', 'Check-in timer started.');
        })} />
      </>}
      {!allowed && reminders && <Button label={reminders.canAskAgain && !reminders.allowed ? 'Allow notifications' : 'Open notification settings'}
        onPress={() => void run(async () => {
          if (reminders.canAskAgain && !reminders.allowed) { await requestPermission(); refresh(); }
          else await Linking.openSettings();
        })} />}
      {allowed && plan.data && !plan.data.scheduled && !due && <Button label="Recheck notification" onPress={refresh} />}
      <Failure error={error} />
      {info && <Txt tone="success">{info}</Txt>}
    </Card>
  </Screen>;
}
