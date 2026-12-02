param(
  [string]$Artifacts,
  [string]$Architectures = 'arm64-v8a,x86_64',
  [string]$GradleInitScript,
  [switch]$SkipMinification
)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
if (!$Artifacts) { $Artifacts = Join-Path $Root 'artifacts' }
if (!$env:ANDROID_HOME -or !(Test-Path $env:ANDROID_HOME)) {
  throw 'Set ANDROID_HOME to your Android SDK directory.'
}
if (!$env:JAVA_HOME -or !(Test-Path (Join-Path $env:JAVA_HOME 'bin/javac.exe'))) {
  throw 'Set JAVA_HOME to a supported JDK (the build was configured with JDK 17).'
}
$env:EXPO_NO_TELEMETRY = '1'
$env:NODE_ENV = 'production'
$GradleArguments = @(':app:assembleRelease', "-PreactNativeArchitectures=$Architectures", '--console=plain', '-Pexpo.android.cmakeObjectPathMax=245')
if ($SkipMinification) {
  $GradleArguments += @('-Pandroid.enableMinifyInReleaseBuilds=false', '-Pandroid.enableShrinkResourcesInReleaseBuilds=false')
}
if ($GradleInitScript) {
  $GradleArguments += @('-I', (Resolve-Path -LiteralPath $GradleInitScript).Path)
}
Push-Location $Root
try {
  & npx.cmd expo prebuild --platform android --no-install --no-clean
  if ($LASTEXITCODE -ne 0) { throw 'Expo Android prebuild failed.' }
  Push-Location (Join-Path $Root 'android')
  try {
    & .\gradlew.bat @GradleArguments
    if ($LASTEXITCODE -ne 0) { throw 'Gradle failed to assemble the Android APK.' }
  } finally { Pop-Location }
  $Apk = Join-Path $Root 'android/app/build/outputs/apk/release/app-release.apk'
  $Signer = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0/apksigner.bat'
  & $Signer verify $Apk
  if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
  New-Item -ItemType Directory -Force -Path $Artifacts | Out-Null
  $Output = Join-Path $Artifacts 'LifeTrack-1.0.0-android.apk'
  Copy-Item -LiteralPath $Apk -Destination $Output -Force
  Get-FileHash -LiteralPath $Output -Algorithm SHA256
} finally { Pop-Location }
