import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRuntime } from '../hooks/runtime';

export function QuickButton() {
  const router = useRouter();
  const { theme } = useRuntime();
  const insets = useSafeAreaInsets();
  return <Pressable accessibilityRole="button" accessibilityLabel="Quick add"
    onPress={() => router.push('/quick-add')}
    style={({ pressed }) => ({
      position: 'absolute', right: 20, bottom: insets.bottom + 66, width: 56, height: 56,
      borderRadius: 28, alignItems: 'center', justifyContent: 'center',
      backgroundColor: theme.primaryFill, opacity: pressed ? 0.72 : 1,
    })}>
    <Ionicons name="add" size={27} color="#fff" />
  </Pressable>;
}
