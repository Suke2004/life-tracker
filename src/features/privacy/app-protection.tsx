import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform, View } from 'react-native';
import * as Authentication from 'expo-local-authentication';
import * as Capture from 'expo-screen-capture';
import { Button, Failure, Screen, State, useAction } from '../../components/ui';
import { openDialer } from '../safety/phone';
import { useRuntime } from '../../hooks/runtime';
import { emergencyNumber } from '../../services/safety';

export async function authenticate(prompt = 'Unlock LifeTrack') {
  if (await Authentication.getEnrolledLevelAsync() === Authentication.SecurityLevel.NONE) {
    throw new Error('Set a device passcode or biometric in your phone settings, then try again.');
  }
  const result = await Authentication.authenticateAsync({ promptMessage: prompt, disableDeviceFallback: false, biometricsSecurityLevel: 'strong' });
  if (!result.success && !['user_cancel', 'system_cancel', 'app_cancel'].includes(result.error)) {
    throw new Error('Your phone could not verify you. Try again using device unlock.');
  }
  return result.success;
}

let captureQueue: Promise<unknown> = Promise.resolve();

export function applyProtection(enabled: boolean) {
  const next = captureQueue.then(async () => {
    if (enabled) {
      if (!await Capture.isAvailableAsync()) throw new Error('Screenshot protection is unavailable on this device.');
      await Capture.preventScreenCaptureAsync('LifeTrack');
      if (Platform.OS === 'ios') await Capture.enableAppSwitcherProtectionAsync(1);
    } else {
      if (Platform.OS === 'ios') await Capture.disableAppSwitcherProtectionAsync();
      await Capture.allowScreenCaptureAsync('LifeTrack');
    }
  });
  captureQueue = next.catch(() => undefined);
  return next;
}

export function AppProtection({ children }: PropsWithChildren) {
  const { settings, deviceLock, theme } = useRuntime();
  const [unlocked, setUnlocked] = useState(false);
  const [applied, setApplied] = useState(!settings.screenProtection && !deviceLock);
  const [captureError, setCaptureError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { busy, error, run } = useAction();
  const enabled = settings.screenProtection || deviceLock;
  const locked = deviceLock && !unlocked;
  const number = emergencyNumber(settings);

  useEffect(() => {
    let active = true;
    if (enabled) setApplied(false);
    void applyProtection(enabled).then(() => {
      if (active) { setApplied(true); setCaptureError(false); }
    }, () => {
      if (active) { setApplied(true); setCaptureError(enabled); }
    });
    return () => { active = false; };
  }, [enabled, attempt]);

  useEffect(() => {
    if (!deviceLock) { setUnlocked(false); return; }
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') setUnlocked(false);
    });
    return () => subscription.remove();
  }, [deviceLock]);

  const waiting = enabled && !applied && !locked;

  return <>
    <View style={{ flex: 1, display: locked || waiting ? 'none' : 'flex' }} accessibilityElementsHidden={locked || waiting}
      importantForAccessibility={locked || waiting ? 'no-hide-descendants' : 'auto'}>{children}</View>
    {waiting && <Screen title="LifeTrack" tone="rose" art="bloom"><State loading /></Screen>}
    {locked && <Screen title="LifeTrack is locked" subtitle="Use your phone’s screen lock to open your private space." tone="mint" art="shield">
      <Button label="Unlock LifeTrack" primary tone="mint" icon="lock-open-outline" disabled={busy} onPress={() => void run(async () => {
        if (await authenticate()) setUnlocked(true);
      })} />
      {number && <Button label={'Open dialer for ' + number} icon="call-outline" disabled={busy} onPress={() => void run(() => openDialer(number))} />}
      <Failure error={error} />
    </Screen>}
    {!locked && !waiting && captureError && <View style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: theme.canvas }}>
      <Failure error="Screenshot protection is unavailable. Check your phone settings." />
      <Button label="Retry screenshot protection" onPress={() => setAttempt(value => value + 1)} />
    </View>}
  </>;
}
