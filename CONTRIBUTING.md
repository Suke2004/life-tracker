# Contributing to LifeTrack

## Set up and test

Use Node.js 22.13 or newer. Run `npm ci`, `npm run typecheck`, `npm test` and `npm run test:ui` before submitting a change. See the [README](README.md#run-from-source) for the Android SDK and development build. Use the [Android QA checklist](docs/ANDROID-QA.md) when a change affects notifications, permissions, native navigation or visual behavior.

## Submit a change

1. Branch from the latest main and use descriptive, focused commits.
2. Include regression coverage when changing persistence, calculation or reminder behavior. Use synthetic records in tests and screenshots.
3. Update the user guide for behavior changes, developer notes for storage or scheduling changes, and the changelog for changes users can see.
4. In the pull request, describe the user-visible change and list the checks you ran. Include the tested OS and device where native behavior matters.

Keep data handling local, bind SQL inputs, and exercise migration or restore with earlier records. See the [development guide](docs/DEVELOPMENT.md) for app invariants. Report privacy or security issues through the [security policy](SECURITY.md).
