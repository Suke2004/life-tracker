import type { ExpoConfig } from 'expo/config';

export default {
  name: 'LifeTrack',
  slug: 'lifetrack',
  version: '1.0.0',
  scheme: 'lifetrack',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  platforms: ['android', 'ios'],
  android: {
    package: 'com.personal.lifetrack',
    allowBackup: false,
    predictiveBackGestureEnabled: true,
  },
  ios: { bundleIdentifier: 'com.personal.lifetrack' },
  plugins: ['expo-router', 'expo-sqlite', 'expo-notifications', '@react-native-community/datetimepicker'],
} satisfies ExpoConfig;
