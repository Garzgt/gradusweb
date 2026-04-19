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

$required = @(
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY'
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

Write-Output 'DONE: Supabase env variables synced to Vercel (production, preview, development).'
