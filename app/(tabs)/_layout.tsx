import { Redirect, Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRuntime } from '../../src/hooks/runtime';

import { QuickButton } from '../../src/components/quick-button';

const tabs = [
  ['index', 'Home', 'house'], ['money', 'Money', 'wallet'], ['health', 'Health', 'heart'],
  ['schedule', 'Schedule', 'calendar'], ['reports', 'Reports', 'bar-chart'],
] as const;

export default function TabLayout() {
  const { settings, theme } = useRuntime();
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  return <><Tabs screenOptions={{
    headerShown: false, tabBarActiveTintColor: theme.primary, tabBarInactiveTintColor: theme.muted,
    tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.line, minHeight: 57 },
    tabBarLabelStyle: { fontSize: 11 }, tabBarHideOnKeyboard: true,
  }}>
    {tabs.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{
      title, tabBarAccessibilityLabel: title, tabBarIcon: ({ color, size }) =>
        <Ionicons name={icon === 'house' ? 'home-outline' : `${icon}-outline`} color={typeof color === 'string' ? color : theme.ink} size={size} />,
    }} />)}
  </Tabs><QuickButton /></>;
}
