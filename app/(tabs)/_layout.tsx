import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '../../src/components/ui';
import { useRuntime } from '../../src/hooks/runtime';
import { toneColors, typography } from '../../src/theme/theme';

import { QuickButton } from '../../src/components/quick-button';

const tabs = [
  ['index', 'Home', 'home', 'rose'], ['money', 'Money', 'wallet', 'gold'], ['health', 'Health', 'heart', 'mint'],
  ['schedule', 'Schedule', 'calendar', 'lilac'], ['reports', 'Reports', 'bar-chart', 'blue'],
] as const;

export default function TabLayout() {
  const { settings, theme, reduceMotion } = useRuntime();
  if (!settings.onboarded) return <Redirect href="/onboarding" />;
  return <><Tabs screenOptions={{
    headerShown: false, animation: reduceMotion ? 'none' : 'fade', tabBarActiveTintColor: theme.primary, tabBarInactiveTintColor: theme.muted,
    tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.line, minHeight: 57 },
    tabBarItemStyle: { minHeight: 54, paddingTop: 2 },
    tabBarLabelStyle: { fontSize: 11, fontFamily: typography.strong }, tabBarHideOnKeyboard: true,
  }}>
    {tabs.map(([name, title, icon, tone]) => <Tabs.Screen key={name} name={name} options={{
      title, tabBarAccessibilityLabel: title, tabBarIcon: ({ focused, color }) =>
        <View style={{ backgroundColor: focused ? toneColors(theme.dark, tone).surface : 'transparent',
          borderRadius: 13, width: 43, height: 29, justifyContent: 'center', alignItems: 'center' }}>
          <Icon name={focused ? icon : `${icon}-outline`} color={focused ? toneColors(theme.dark, tone).ink : typeof color === 'string' ? color : theme.ink} size={19} />
        </View>,
    }} />)}
  </Tabs><QuickButton /></>;
}
