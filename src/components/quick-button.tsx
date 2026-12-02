import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Animated, Pressable } from 'react-native';
import { Icon } from './ui';
import { useRuntime } from '../hooks/runtime';
import { usePressMotion } from '../hooks/press-motion';
import { toneColors } from '../theme/theme';

export function QuickButton() {
  const router = useRouter();
  const { theme } = useRuntime();
  const insets = useSafeAreaInsets();
  const { scale, ...press } = usePressMotion();
  return <Pressable accessibilityRole="button" accessibilityLabel="Quick add"
    onPress={() => router.push('/quick-add')} {...press}
    style={({ pressed }) => ({
      position: 'absolute', right: 20, bottom: insets.bottom + 66, width: 56, height: 56,
      borderRadius: 20, alignItems: 'center', justifyContent: 'center',
      backgroundColor: toneColors(theme.dark, 'rose').fill, opacity: pressed ? 0.88 : 1, elevation: 5,
      shadowColor: theme.hero, shadowOpacity: 0.20, shadowRadius: 7, shadowOffset: { width: 0, height: 3 },
    })}>
    <Animated.View style={{ transform: [{ scale }] }}><Icon name="add" size={28} color="#fff" /></Animated.View>
  </Pressable>;
}
