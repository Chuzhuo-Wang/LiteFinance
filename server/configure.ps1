$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(Test-Path .env){throw 'Existing .env found. Edit it directly.'}
$secret=Read-Host 'MySQL password for litefinance_user' -AsSecureString
$password=[Net.NetworkCredential]::new('', $secret).Password
if(!$password){throw 'Missing password'}
$jwt=([guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N'))
$cfg=(Get-Content .env.example -Raw).Replace('DB_PASSWORD=""','DB_PASSWORD_B64='+[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($password))).Replace('JWT_SECRET=',"JWT_SECRET=$jwt")
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'),$cfg)
node src/check.js
