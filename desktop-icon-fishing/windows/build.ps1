param([string]$SdkPath, [switch]$Package)
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$game = Join-Path $project 'game'
$dist = Join-Path $project 'dist'
$fx = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$version = '1.0.3967.48'
if (-not (Test-Path -LiteralPath "$fx\csc.exe")) { throw 'Install the .NET Framework 4.8 for x64.' }
New-Item -Path $dist -ItemType Directory -Force | Out-Null
if (-not $SdkPath) {
    $cache = Join-Path $env:USERPROFILE ".nuget\packages\microsoft.web.webview2\$version"
    $local = Join-Path $dist "sdk-$version"
    $vs = Get-ChildItem -Path "$env:ProgramFiles\Microsoft Visual Studio\*\*\Common7\IDE\PrivateAssemblies\Microsoft.Web.WebView2.Core.dll" -ErrorAction SilentlyContinue |
        Where-Object { $_.VersionInfo.ProductVersion -eq $version -and (Test-Path -LiteralPath (Join-Path $_.DirectoryName 'WebView2Loader.dll')) } | Select-Object -First 1
    if (Test-Path -LiteralPath "$cache\lib\net462\Microsoft.Web.WebView2.Core.dll") { $SdkPath = $cache }
    elseif ($vs) { $SdkPath = $vs.DirectoryName }
    else {
        $SdkPath = $local
        if (-not (Test-Path -LiteralPath "$local\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
            $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$dist\sdk.zip"
            Expand-Archive -LiteralPath "$dist\sdk.zip" -DestinationPath $local -Force
        }
    }
}
$SdkPath = (Resolve-Path -LiteralPath $SdkPath).Path
$core = Join-Path $SdkPath 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$loader = Join-Path $SdkPath 'runtimes\win-x64\native\WebView2Loader.dll'
if (Test-Path -LiteralPath "$SdkPath\Microsoft.Web.WebView2.Core.dll") {
    $core = Join-Path $SdkPath 'Microsoft.Web.WebView2.Core.dll'
    $loader = Join-Path $SdkPath 'WebView2Loader.dll'
}
foreach ($dll in $core,$loader) {
    if ((Get-Item -LiteralPath $dll).VersionInfo.ProductVersion -ne $version) { throw "Expected WebView2 SDK $version in $SdkPath." }
}
$refs = @('WindowsBase','PresentationCore','PresentationFramework') | ForEach-Object { "/r:$fx\WPF\$_.dll" }
$refs += @('/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Xaml.dll',"/r:$core","/resource:$core,core.dll","/resource:$loader,loader.dll")
$ui = Get-ChildItem -LiteralPath $game -File | Where-Object { $_.Extension -in '.html','.css','.js' }
$art = Get-ChildItem -LiteralPath (Join-Path $game 'art') -Filter '*.png' -File
foreach ($asset in @($ui)+@($art)) {
    $refs += "/resource:$($asset.FullName),$($asset.Name)"
}
$files = (Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*.cs').FullName
$files += @((Join-Path $project 'tests\Smoke.cs'))
$exe = Join-Path $dist 'DesktopIconFishing.exe'
& "$fx\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "/out:$exe" "/win32icon:$PSScriptRoot\app.ico" @refs @files
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
Get-Item -LiteralPath $exe | Select-Object Name,Length
if ($Package) {
    $release = (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
    $zip = Join-Path $dist "DesktopIconFishing-v$release-win-x64.zip"
    Compress-Archive -LiteralPath $exe -DestinationPath $zip -Force
    Write-Host $zip
    Write-Host "SHA256 $((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash)"
}
