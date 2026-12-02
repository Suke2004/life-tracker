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
    blockedPermissions: ['android.permission.READ_MEDIA_IMAGES'],
    adaptiveIcon: { foregroundImage: './assets/adaptive-foreground.png', backgroundColor: '#793F94' },
    predictiveBackGestureEnabled: true,
  },
  ios: { bundleIdentifier: 'com.personal.lifetrack' },
  plugins: [
    'expo-router', 'expo-sqlite', 'expo-notifications', '@react-native-community/datetimepicker',
    ['expo-location', {
      locationWhenInUsePermission: 'Allow LifeTrack to attach your current location when you choose to share it.',
      locationAlwaysPermission: false, locationAlwaysAndWhenInUsePermission: false,
      motionUsagePermission: false, locationFullAccuracyPermission: false,
    }],
    ['expo-local-authentication', { faceIDPermission: 'Allow LifeTrack to unlock using Face ID.' }],
    './plugins/with-offline-release.cjs',
  ],
} satisfies ExpoConfig;
