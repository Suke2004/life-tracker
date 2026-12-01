const { withDangerousMod } = require('expo/config-plugins');
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');

module.exports = config => withDangerousMod(config, ['android', async config => {
  const directory = join(config.modRequest.platformProjectRoot, 'app', 'src', 'release');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'AndroidManifest.xml'), `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />
</manifest>
`);
  return config;
}]);
