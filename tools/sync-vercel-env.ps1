$ErrorActionPreference = 'Stop'

$envMap = @{}
Get-Content .env.local | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
    $name = $matches[1]
    $value = $matches[2]

    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }

    $envMap[$name] = $value
  }
}

if (
  (-not $envMap.ContainsKey('NEXT_PUBLIC_RECAPTCHA_SITE_KEY') -or [string]::IsNullOrWhiteSpace($envMap['NEXT_PUBLIC_RECAPTCHA_SITE_KEY'])) -and
  $envMap.ContainsKey('RECAPTCHA_SITE_KEY') -and
  -not [string]::IsNullOrWhiteSpace($envMap['RECAPTCHA_SITE_KEY'])
) {
  $envMap['NEXT_PUBLIC_RECAPTCHA_SITE_KEY'] = $envMap['RECAPTCHA_SITE_KEY']
  Write-Output 'INFO: Using RECAPTCHA_SITE_KEY as NEXT_PUBLIC_RECAPTCHA_SITE_KEY for backward compatibility.'
}

$required = @(
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'NEXT_PUBLIC_RECAPTCHA_SITE_KEY',
  'RECAPTCHA_SECRET_KEY',
  'BREVO_API_KEY',
  'BREVO_SENDER_EMAIL',
  'BREVO_SENDER_NAME'
)

$targets = @('production', 'preview', 'development')

foreach ($key in $required) {
  if (-not $envMap.ContainsKey($key) -or [string]::IsNullOrWhiteSpace($envMap[$key])) {
    throw "Missing or empty required key in .env.local: $key"
  }
}

foreach ($key in $required) {
  $value = $envMap[$key]

  foreach ($target in $targets) {
    npx vercel env add $key $target --value "$value" --force --yes | Out-Null
    Write-Output "SET $key -> $target"
  }
}

Write-Output 'DONE: Required env variables (Supabase + reCAPTCHA) synced to Vercel (production, preview, development).'
