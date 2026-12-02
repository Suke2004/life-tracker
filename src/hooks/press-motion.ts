import { useRef } from 'react';
import { Animated } from 'react-native';
import { useRuntime } from './runtime';

export function usePressMotion() {
  const { reduceMotion } = useRuntime();
  const scale = useRef(new Animated.Value(1)).current;
  function update(value: number) {
    if (reduceMotion !== false) { scale.setValue(1); return; }
    Animated.spring(scale, { toValue: value, speed: 32, bounciness: 3, useNativeDriver: true }).start();
  }
  return { scale, onPressIn: () => update(0.94), onPressOut: () => update(1) };
}
