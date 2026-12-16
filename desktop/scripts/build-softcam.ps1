# Builds softcam (the virtual camera driver) for 64-bit and 32-bit Windows
# and copies the DLLs into desktop/vcam, where the installer picks them up.
# Needs Git and Visual Studio's MSBuild (C++ build tools) on the PATH.
$ErrorActionPreference = "Stop"

# A fixed version, so every build gives the same result
$commit = "a4831804b33d9e8575c075d83e1584ca133c77f6"
$work = Join-Path $env:TEMP "softcam-src"
$out = Join-Path $PSScriptRoot "..\vcam"

if (Test-Path $work) { Remove-Item $work -Recurse -Force }
git clone https://github.com/tshino/softcam.git $work
git -C $work checkout $commit

# Give the virtual camera its own name ("ASCII Camera") and ID
node (Join-Path $PSScriptRoot "patch-softcam.js") $work
if ($LASTEXITCODE -ne 0) { throw "Could not rename the virtual camera" }

foreach ($platform in @("x64", "Win32")) {
  msbuild "$work\softcam.sln" /t:softcam /p:Configuration=Release /p:Platform=$platform /m /v:minimal
  if ($LASTEXITCODE -ne 0) { throw "The softcam build failed for $platform" }

  $dll = Get-ChildItem $work -Recurse -Filter softcam.dll |
    Where-Object { $_.FullName -match "\\$platform\\Release\\" } |
    Select-Object -First 1
  if (-not $dll) { throw "softcam.dll was not found for $platform" }

  $target = Join-Path $out $platform
  New-Item -ItemType Directory -Force -Path $target | Out-Null
  Copy-Item $dll.FullName (Join-Path $target "softcam.dll")
  Write-Host "Built $platform softcam.dll"
}

# softcam is MIT licensed: keep its license next to the DLLs
Copy-Item (Join-Path $work "LICENSE") (Join-Path $out "softcam-LICENSE.txt")
