import type { ExpoConfig } from 'expo/config';

export default {
  name: 'LifeTrack',
  slug: 'lifetrack',
  version: '1.0.0',
  scheme: 'lifetrack',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  platforms: ['android', 'ios'],
  android: {
    package: 'com.personal.lifetrack',
    allowBackup: false,
    adaptiveIcon: { foregroundImage: './assets/adaptive-foreground.png', backgroundColor: '#0066cc' },
    predictiveBackGestureEnabled: true,
  },
  ios: { bundleIdentifier: 'com.personal.lifetrack' },
  plugins: ['expo-router', 'expo-sqlite', 'expo-notifications', '@react-native-community/datetimepicker', './plugins/with-offline-release.cjs'],
} satisfies ExpoConfig;
