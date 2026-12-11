param([switch]$AcceptAndroidSdkLicense)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (-not $AcceptAndroidSdkLicense) { throw 'Read https://developer.android.com/studio/terms and explicitly pass -AcceptAndroidSdkLicense before installing the SDK.' }
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolRoot = Join-Path $projectRoot '.tooling'
$downloads = Join-Path $toolRoot 'downloads'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null

function Get-VerifiedDownload([string]$Url, [string]$Path, [string]$Checksum, [string]$Algorithm = 'SHA256') {
    if (-not (Test-Path -LiteralPath $Path)) { Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Path }
    if ((Get-FileHash -LiteralPath $Path -Algorithm $Algorithm).Hash.ToLowerInvariant() -ne $Checksum.Trim().ToLowerInvariant()) { throw "Checksum mismatch: $Path" }
}

$jdkParent = Join-Path $toolRoot 'jdk'
$jdk = Get-ChildItem -LiteralPath $jdkParent -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $jdk) {
    Write-Output 'Downloading vendor-verified Temurin JDK 21...'
    $javaPackages = Invoke-RestMethod 'https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse'
    $javaPackage = $javaPackages[0].binary.package
    $javaZip = Join-Path $downloads 'jdk21.zip'
    Get-VerifiedDownload $javaPackage.link $javaZip $javaPackage.checksum
    Expand-Archive -LiteralPath $javaZip -DestinationPath $jdkParent -Force
    $jdk = Get-ChildItem -LiteralPath $jdkParent -Directory | Select-Object -First 1
}
$env:JAVA_HOME = $jdk.FullName
$env:PATH = (Join-Path $jdk.FullName 'bin') + [IO.Path]::PathSeparator + $env:PATH

$gradleParent = Join-Path $toolRoot 'gradle'
$gradle = Join-Path $gradleParent 'gradle-8.13/bin/gradle.bat'
if (-not (Test-Path -LiteralPath $gradle)) {
    Write-Output 'Downloading checksum-verified Gradle 8.13...'
    $gradleSha = (Invoke-WebRequest -UseBasicParsing 'https://services.gradle.org/distributions/gradle-8.13-bin.zip.sha256').Content
    if ($gradleSha -is [byte[]]) { $gradleSha = [Text.Encoding]::UTF8.GetString($gradleSha) }
    $gradleZip = Join-Path $downloads 'gradle-8.13.zip'
    Get-VerifiedDownload 'https://services.gradle.org/distributions/gradle-8.13-bin.zip' $gradleZip ([string]$gradleSha)
    Expand-Archive -LiteralPath $gradleZip -DestinationPath $gradleParent -Force
}
$sdkRoot = Join-Path $toolRoot 'android-sdk'
$sdkManager = Join-Path $sdkRoot 'cmdline-tools/latest/bin/sdkmanager.bat'
if (-not (Test-Path -LiteralPath $sdkManager)) {
    Write-Output 'Downloading Android command-line tools from the official SDK repository...'
    [xml]$repository = (Invoke-WebRequest -UseBasicParsing 'https://dl.google.com/android/repository/repository2-1.xml').Content
    $sdkPackage = $repository.SelectSingleNode("//*[local-name()='remotePackage' and @path='cmdline-tools;latest']")
    $archive = @($sdkPackage.archives.archive) | Where-Object { $_.'host-os' -eq 'windows' } | Select-Object -First 1
    if (-not $archive) { throw 'Official Windows SDK tools were not found.' }
    $sdkZip = Join-Path $downloads 'android-tools.zip'
    $sdkChecksum = [string]$archive.complete.checksum.'#text'
    if (-not $sdkChecksum) { $sdkChecksum = [string]$archive.complete.checksum }
    $algorithm = ([string]$archive.complete.checksum.type).ToUpperInvariant().Replace('-','')
    if (-not $algorithm) { $algorithm = 'SHA1' }
    Get-VerifiedDownload ('https://dl.google.com/android/repository/' + [string]$archive.complete.url) $sdkZip $sdkChecksum $algorithm
    $unpacked = Join-Path $toolRoot 'sdk-unpacked'
    Expand-Archive -LiteralPath $sdkZip -DestinationPath $unpacked -Force
    $latest = Join-Path $sdkRoot 'cmdline-tools/latest'
    New-Item -ItemType Directory -Force -Path $latest | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $unpacked 'cmdline-tools') | Copy-Item -Destination $latest -Recurse -Force
}
$env:ANDROID_HOME = $sdkRoot
$env:ANDROID_SDK_ROOT = $sdkRoot
$env:ANDROID_USER_HOME = Join-Path $toolRoot 'android-user'
$env:GRADLE_USER_HOME = Join-Path $toolRoot 'gradle-home'
New-Item -ItemType Directory -Force -Path $env:ANDROID_USER_HOME, $env:GRADLE_USER_HOME | Out-Null
Write-Output 'Accepting the SDK license explicitly authorized for this build...'
$licenseLog = Join-Path $downloads 'sdk-licenses.log'
(1..80 | ForEach-Object { 'y' }) | & $sdkManager "--sdk_root=$sdkRoot" '--licenses' *> $licenseLog
if ($LASTEXITCODE -ne 0) { throw "SDK license command failed; see $licenseLog" }
Write-Output 'Preparing platform tools; Gradle resolves the required SDK platform and build tools...'
& $sdkManager "--sdk_root=$sdkRoot" 'platform-tools'
if ($LASTEXITCODE -ne 0) { throw 'SDK installation failed.' }
Write-Output 'Building and linting Mizan Android...'
& $gradle '-p' $PSScriptRoot 'assembleDebug' 'lintDebug' '--no-daemon' '--console=plain'
if ($LASTEXITCODE -ne 0) { throw 'Android build or lint failed.' }
Write-Output (Join-Path $PSScriptRoot 'app/build/outputs/apk/debug/app-debug.apk')
