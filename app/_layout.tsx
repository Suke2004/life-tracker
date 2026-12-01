import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { RuntimeProvider, useRuntime } from '../src/hooks/runtime';
import { Screen, State } from '../src/components/ui';

import { NotificationLinks } from '../src/features/schedule/notification-links';

export default function Layout() {
  return <RuntimeProvider><Navigation /></RuntimeProvider>;
}

function Navigation() {
  const { db, theme, failed, reload } = useRuntime();
  if (!db || failed) return <Screen title="LifeTrack"><State loading={!failed} error={failed} retry={reload} /></Screen>;
  const navigation = theme.dark ? DarkTheme : DefaultTheme;
  return <ThemeProvider value={{ ...navigation, colors: { ...navigation.colors, primary: theme.primary, background: theme.canvas, card: theme.card, text: theme.ink, border: theme.line } }}>
    <StatusBar style={theme.dark ? 'light' : 'dark'} />
    <Stack screenOptions={{ contentStyle: { backgroundColor: theme.canvas }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      {(['account/edit','transaction/edit','log/edit','medicine/edit','task/edit','occurrence/[id]','quick-add','settings','restore'] as const).map(name =>
        <Stack.Screen key={name} name={name} options={{ title: name === 'settings' ? 'LifeTrack' : '', presentation: 'modal' }} />)}
    </Stack>
    <NotificationLinks />
  </ThemeProvider>;
}
