# Build and verify LifeTrack on iPhone

For direct installation, export a device build signed by an Apple Developer Program team. The ad hoc provisioning profile must include the iPhone's device identifier (UDID) and match the app's bundle identifier, `com.personal.lifetrack`. For a fork, set an identifier that your team owns before its first build. A simulator build runs in iOS Simulator on a Mac. [Apple device distribution](https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices)

## Preview on an iPhone with Expo Go

Install the current Expo Go from the App Store. Connect the iPhone and development computer to the same network, then run the following from the repository.

```sh
npm ci
npx expo start --go --lan
```

Scan the terminal QR code with the iPhone camera and open it in Expo Go. Keep Metro running while you use the preview. Expo Go lets you try the app without an Apple Developer membership. To verify LifeTrack’s own app icon, standalone launch, Face ID, and native build settings, use a signed build. [Expo Go setup](https://docs.expo.dev/get-started/start-developing/) · [Face ID support](https://docs.expo.dev/versions/latest/sdk/local-authentication/)

## Hosted EAS build from Windows or macOS

1. Sign in with `npx eas-cli@latest login`. On the first build for your checkout, run `npx eas-cli@latest init` to link it to the intended Expo project. If the CLI asks for a config edit, add the project ID it supplies under `extra.eas.projectId` in `app.config.ts`.
2. Run `npx eas-cli@latest device:create`. Open the registration link on the target iPhone and finish registration. Keep the UDID and signing material in the authorized team accounts.
3. Run `npx eas-cli@latest build --platform ios --profile preview`. This uploads the build source to Expo. Follow the signing prompts for your Apple Developer team, select the registered device and use a provisioning profile that includes it. The `preview` profile uses internal distribution and bundles JavaScript for standalone use.
4. Open the completed build's **Install** link on the registered iPhone. Enable Developer Mode in **Settings → Privacy & Security** if the phone requests it, then launch LifeTrack. Download the signed `.ipa` from the build page if you need a copy. Register any additional phones and rebuild or re-sign with an updated profile.

Internal EAS build links are accessible to anyone with the link by default. Use the project's authenticated access setting if the link is intended for signed-in team members only. Device provisioning governs installation. [Expo build setup](https://docs.expo.dev/build/setup/) · [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/) · [Apple Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)

## Local Xcode build on macOS

Use a Mac with Xcode and CocoaPods, Node 22.13 or later, and access to the Apple Developer team that owns the bundle identifier. Add the iPhone to the team through Xcode or the Apple Developer portal. [Apple device registration](https://developer.apple.com/help/account/devices/devices-overview)

```sh
npm ci
npx expo prebuild --platform ios
open ios/LifeTrack.xcworkspace
```

1. In **Signing & Capabilities**, select your team and verify the bundle identifier. Choose a physical iPhone or generic iOS device as the run destination and select **Product → Archive**.
2. In Organizer, select **Distribute App** and choose the registered-device distribution method. Current Xcode labels its standard route **Release Testing**. Use the ad hoc options when selecting a specific provisioning profile. Confirm the target iPhone is included and export the signed `.ipa` into `artifacts/`.
3. Pair the registered iPhone with the Mac and install the exported app using Xcode's Device Hub or Apple Configurator. Follow the phone's Developer Mode prompt if it appears. [Apple archive and install steps](https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices)

## Verify on a physical iPhone

- Record the build version, commit, device model and iOS version. Launch the signed build with the phone offline and confirm it opens without Metro. Complete onboarding and reopen the app to verify that data persists.
- Test period logging and an estimated reminder, a hydration reminder, and a weekly money review. Record iOS permission status and verify notification delivery while the app is in the background. Open an alert to check that it reaches the expected screen. Check private wording on the Lock Screen.
- Log an expense and transfer savings. Verify balances, the savings milestone, and motion with iOS Reduce Motion enabled. Confirm the layout at larger Dynamic Type sizes and in dark mode.
- Exercise Face ID or passcode app lock, one-time location permission, and the in-progress period picker. Export and restore a backup with the iOS document picker and share sheet.
- Record observed results in the [verification record](VERIFICATION.md).
