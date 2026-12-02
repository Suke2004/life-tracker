import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RuntimeProvider, useRuntime } from '../src/hooks/runtime';
import { Screen, State } from '../src/components/ui';
import { FeedbackProvider } from '../src/components/feedback';

import { NotificationLinks } from '../src/features/schedule/notification-links';
import { AppProtection } from '../src/features/privacy/app-protection';

export default function Layout() {
  return <RuntimeProvider><Navigation /></RuntimeProvider>;
}

function Navigation() {
  const { db, theme, reduceMotion, failed, reload } = useRuntime();
  const [fonts, fontError] = useFonts({ DMSans_400Regular, DMSans_600SemiBold, InstrumentSerif_400Regular, BricolageGrotesque_700Bold, ...Ionicons.font });
  if (!db || failed) return <Screen title="LifeTrack" tone="rose" art="bloom"><State loading={!failed} error={failed} retry={reload} /></Screen>;
  if (!fonts && !fontError) return <Screen title="LifeTrack" tone="rose" art="bloom"><State loading /></Screen>;
  const navigation = theme.dark ? DarkTheme : DefaultTheme;
  return <ThemeProvider value={{ ...navigation, colors: { ...navigation.colors, primary: theme.primary, background: theme.canvas, card: theme.card, text: theme.ink, border: theme.line } }}>
    <StatusBar style={theme.dark ? 'light' : 'dark'} />
    <AppProtection>
    <FeedbackProvider>
    <Stack screenOptions={{ contentStyle: { backgroundColor: theme.canvas }, headerBackButtonDisplayMode: 'minimal',
      headerShadowVisible: false, animation: reduceMotion ? 'none' : 'fade_from_bottom', animationDuration: 240 }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      {(['account/edit','transaction/edit','log/edit','medicine/edit','task/edit','occurrence/[id]','quick-add','settings','restore','wellness/edit','safety','trusted-contact'] as const).map(name =>
        <Stack.Screen key={name} name={name} options={{ title: name === 'settings' ? 'LifeTrack' : '', presentation: 'modal' }} />)}
    </Stack>
    <NotificationLinks />
    </FeedbackProvider>
    </AppProtection>
  </ThemeProvider>;
}
