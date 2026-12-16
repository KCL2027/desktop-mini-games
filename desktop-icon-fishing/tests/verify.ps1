param([string]$Package)
$ErrorActionPreference = 'Stop'
$dist = Join-Path (Split-Path -Parent $PSScriptRoot) 'dist'
if (-not $Package) {
    $Package = (Get-ChildItem -LiteralPath $dist -Filter 'DesktopIconFishing-v*-win-x64.zip' | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
}
if (-not $Package) { throw 'Build a release with windows\build.ps1 -Package first.' }
$check = Join-Path $dist ('check-' + [Guid]::NewGuid().ToString('N').Substring(0,8))
Expand-Archive -LiteralPath $Package -DestinationPath $check
$exe = Join-Path $check 'DesktopIconFishing.exe'
if (-not (Test-Path -LiteralPath $exe) -or @(Get-ChildItem -LiteralPath $check).Count -ne 1) { throw 'Unexpected release content.' }
$process = Start-Process -FilePath $exe -WorkingDirectory $check -ArgumentList '--verify','report' -WindowStyle Hidden -PassThru
Write-Host $check
if (-not $process.WaitForExit(65000)) { throw "Verification timed out. Test PID $($process.Id)" }
if (Test-Path -LiteralPath "$check\report\checks.txt") { Get-Content -LiteralPath "$check\report\checks.txt" -Encoding UTF8 }
if (Test-Path -LiteralPath "$check\report\error.txt") { Get-Content -LiteralPath "$check\report\error.txt" -Encoding UTF8 }
if ($process.ExitCode -ne 0) { throw "Verification failed with exit code $($process.ExitCode)" }
Write-Host 'Windows release smoke test passed.'
