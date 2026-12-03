# Build and release

## Versions

- The version is a plain number (`0.5.0`) in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`; all three match. Windows installers reject pre-release suffixes such as `-beta.1`.
- The product stage (`APP_VERSION_STAGE` = "Beta" in `src/Shared/Lib/Config/AppVersionStage.ts`) is appended in the UI and goes into the release title and installer names (`NoSVG_0.5.0_Beta_x64-setup.exe`). Clear it when NoSVG leaves beta.
- Tags are plain versions (`v0.5.0`). An annotated tag's message becomes the release notes.

## Release workflow

`.github/workflows/release.yml` runs on a `v*` tag, or by hand with a tag and a platform list:

1. `quality`: `pnpm check`, `cargo fmt --check`, `pnpm release:verify`.
2. `create-release`: a draft release named after the version and stage.
3. `build`: Windows (NSIS only), macOS and Linux through `tauri-apps/tauri-action`, uploading to the draft. Files of platforms left out of a manual run stay in the draft, so one failed platform is rebuilt alone.
4. `publish`: downloads every asset, writes `latest.json` (`scripts/write-updater-manifest.mjs`) and `SHA256SUMS`, attaches `THIRD_PARTY_NOTICES.txt`, and publishes the release as Latest.

The workflow uses the repository's own `GITHUB_TOKEN`.

## Updater

- Installed copies poll `https://github.com/bigclumsypanda/nosvg-app/releases/latest/download/latest.json` (`plugins.updater.endpoints` in `tauri.conf.json`).
- The bundler signs every update package with the minisign key in secrets `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Its public half is `plugins.updater.pubkey`. Installed copies reject packages signed with any other key: never rotate it casually, never lose the private key.
- `write-updater-manifest.mjs` refuses to publish a manifest whose packages do not verify against that key and version.

## Code signing (optional)

Each platform ships unsigned (macOS ad-hoc) when its secrets are absent.

| Secret                                             | Platform | Purpose                                                   |
| -------------------------------------------------- | -------- | --------------------------------------------------------- |
| `WINDOWS_CERTIFICATE`                              | Windows  | Base64 PFX for Authenticode (`scripts/sign-windows.ps1`)  |
| `WINDOWS_CERTIFICATE_PASSWORD`                     | Windows  | PFX password                                              |
| `WINDOWS_CERTIFICATE_THUMBPRINT`                   | Windows  | Optional; derived from the PFX otherwise                  |
| `APPLE_CERTIFICATE` / `APPLE_CERTIFICATE_PASSWORD` | macOS    | Base64 `.p12` Developer ID Application certificate        |
| `KEYCHAIN_PASSWORD`                                | macOS    | Ephemeral CI keychain password                            |
| `APPLE_ID` / `APPLE_PASSWORD` / `APPLE_TEAM_ID`    | macOS    | Notarization (app-specific password)                      |
| `APPIMAGE_GPG_KEY` / `APPIMAGE_GPG_PASSPHRASE`     | Linux    | AppImage signature; the public key ships with the release |

An empty signing variable counts as a signing request for the bundler and linuxdeploy, so the workflow exports these only when the secret exists.

## Third-party notices

`THIRD_PARTY_NOTICES.txt` covers pnpm production dependencies and every crate linked into the binary. Regenerate with `pnpm notices` after a runtime dependency changes and commit the result.

## Runtime identity

The bundle `identifier` decides where app data, the database and keyring entries live: never change it.
