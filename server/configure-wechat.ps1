$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$file = Join-Path $PSScriptRoot '.env'
$config = [IO.File]::ReadAllText($file)
$id = (Get-Content ../client/src/manifest.json -Raw -Encoding UTF8 | ConvertFrom-Json).'mp-weixin'.appid
if ($id -notmatch '^wx[0-9a-f]{16}$') { throw 'Invalid AppID' }
$inputSecret = Read-Host "AppSecret for $id (hidden)" -AsSecureString
$value = [Net.NetworkCredential]::new('', $inputSecret).Password.Trim()
if ($value -cnotmatch '^[A-Za-z0-9_-]{32,128}$') { throw 'Invalid AppSecret format. File unchanged.' }
$config = [regex]::Replace($config,'(?m)^[ \t]*WX_APP_(?:ID|SECRET)[ \t]*=.*?(?:\r?\n|$)','')
[IO.File]::WriteAllText($file,$config.TrimEnd()+"`r`nWX_APP_ID=$id`r`nWX_APP_SECRET=$value`r`n")
Remove-Variable value,inputSecret
Write-Host 'Saved locally. Restart the API server to apply.'
