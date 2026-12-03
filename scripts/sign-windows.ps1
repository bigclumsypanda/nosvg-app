param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$ArtifactPath
)

$ErrorActionPreference = "Stop"

$thumbprint = $env:WINDOWS_CERTIFICATE_THUMBPRINT
$importedCertificate = $null

# No code-signing certificate configured: the installer ships unsigned and
# Windows SmartScreen asks users to confirm the first launch.
if ([string]::IsNullOrWhiteSpace($thumbprint) -and [string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE)) {
  Write-Host "No Windows signing certificate configured; leaving $ArtifactPath unsigned."
  exit 0
}

# CI path: import the base64 PFX from GitHub Actions secrets into the user
# store for this run only. The secret value is never printed or persisted.
if ([string]::IsNullOrWhiteSpace($thumbprint) -and -not [string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE)) {
  if ([string]::IsNullOrWhiteSpace($env:WINDOWS_CERTIFICATE_PASSWORD)) {
    throw "WINDOWS_CERTIFICATE_PASSWORD is required together with WINDOWS_CERTIFICATE"
  }
  $pfxBytes = [Convert]::FromBase64String($env:WINDOWS_CERTIFICATE)
  $store = New-Object System.Security.Cryptography.X509Certificates.X509Store("My", "CurrentUser")
  $store.Open("ReadWrite")
  try {
    $certificate = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($pfxBytes, $env:WINDOWS_CERTIFICATE_PASSWORD)
    $store.Add($certificate)
    $importedCertificate = $certificate
    $thumbprint = $certificate.Thumbprint
  } finally {
    $store.Close()
  }
}

if ([string]::IsNullOrWhiteSpace($thumbprint)) {
  throw "WINDOWS_CERTIFICATE_THUMBPRINT (or WINDOWS_CERTIFICATE + WINDOWS_CERTIFICATE_PASSWORD in CI) is required for Windows release signing"
}

try {
  $signtool = Get-Command signtool.exe -ErrorAction Stop
  & $signtool.Source sign `
    /sha1 $thumbprint `
    /fd SHA256 `
    /tr https://timestamp.digicert.com `
    /td SHA256 `
    $ArtifactPath

  if ($LASTEXITCODE -ne 0) {
    throw "signtool failed with exit code $LASTEXITCODE"
  }

  # Never ship a build as signed when the signature did not stick.
  & $signtool.Source verify /pa /v $ArtifactPath
  if ($LASTEXITCODE -ne 0) {
    throw "signtool verify failed with exit code $LASTEXITCODE"
  }
} finally {
  if ($importedCertificate -ne $null) {
    $cleanup = New-Object System.Security.Cryptography.X509Certificates.X509Store("My", "CurrentUser")
    $cleanup.Open("ReadWrite")
    try {
      $cleanup.Remove($importedCertificate)
    } finally {
      $cleanup.Close()
    }
  }
}
