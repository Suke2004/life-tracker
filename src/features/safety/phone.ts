import { AppState, Linking } from 'react-native';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';

export async function openDialer(number: string) {
  try { await Linking.openURL('tel:' + number); }
  catch { throw new Error('The dialer could not open. Dial ' + number + ' using a phone.'); }
}

export async function draftMessage(number: string, body: string) {
  try {
    if (!await SMS.isAvailableAsync()) throw new Error();
    await SMS.sendSMSAsync(number, body);
  } catch { throw new Error('Messages could not open. Use the number shown to reach your contact.'); }
}

async function locate(signal: AbortSignal) {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (signal.aborted) throw new Error('Location request canceled.');
  if (!permission.granted) throw new Error('Location access is off. You can still send a text and type your location.');
  if (!await Location.hasServicesEnabledAsync()) throw new Error('Turn on location services or type your location in a text.');
  if (signal.aborted) throw new Error('Location request canceled.');

  return new Promise<Location.LocationObject>((resolve, reject) => {
    let subscription: Location.LocationSubscription | undefined;
    let finished = false;
    const finish = (result: Location.LocationObject | Error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      subscription?.remove();
      if (result instanceof Error) reject(result);
      else resolve(result);
    };
    const cancel = () => finish(new Error('Location request canceled.'));
    const unavailable = () => finish(new Error('Could not get a current location. Try outside or send a text with your location.'));
    const timer = setTimeout(unavailable, 15_000);
    signal.addEventListener('abort', cancel, { once: true });
    const started = Date.now();
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }, position => {
      if (position.timestamp >= started - 30_000) finish(position);
    }, unavailable).then(watch => { if (finished) watch.remove(); else subscription = watch; }, unavailable);
  });
}

export async function draftLocation(number: string, signal: AbortSignal, onLocated: () => void) {
  const { coords } = await locate(signal);
  if (signal.aborted) return;
  if (AppState.currentState !== 'active') throw new Error('Keep LifeTrack open while preparing a location text.');
  onLocated();
  const point = [coords.latitude.toFixed(5), coords.longitude.toFixed(5)].join(',');
  const accuracy = coords.accuracy != null ? ' (estimated accuracy ' + Math.max(1, Math.round(coords.accuracy)) + ' m)' : '';
  await draftMessage(number, 'Here is my current location' + accuracy + ': https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(point));
}
