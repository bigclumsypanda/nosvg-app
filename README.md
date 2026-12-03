<p align="center">
  <img src="logo.png" alt="NoSVG" width="128" height="128">
</p>

<h1 align="center">NoSVG</h1>

<p align="center">
  A desktop, AI-first SVG generator and editor for Windows, macOS and Linux.<br>
  Free and open source.
</p>

<p align="center">
  <a href="https://github.com/bigclumsypanda/nosvg-app/releases/latest"><strong>Download</strong></a>
  ·
  <a href="https://github.com/bigclumsypanda/nosvg-app/issues">Report a problem</a>
  ·
  <a href="CONTRIBUTING.md">Contribute</a>
  ·
  <a href="#support-the-project">Support the project</a>
</p>

---

## What it is

NoSVG is not a conventional vector editor with AI bolted on. You work with semantic layers, groups, adjustable parameters, references and a chat; the AI edits your artwork through a structured tool set that touches only the parts of the SVG it needs to.

- **Asset-first** — transparent assets by default, no background unless you ask for one.
- **Semantic layers and parameters** — the agent names what it draws and exposes colors, sizes and toggles you can fine-tune in the Inspector.
- **Every change is reversible** — AI edits, drawing and layer changes all go through Undo/Redo.
- **Packs and frames** — one portable `.nosvg` project file holds several workspaces with named frames, autosave and crash recovery.
- **Project files** — pictures (PNG, JPEG, WebP, GIF, SVG) and documents (PDF, TXT, Markdown, CSV, JSON) live inside the project; the agent reads, places and mentions them.
- **Drawing mode** — sketch over a frame with pens, brushes, shapes and text.
- **Bring your own AI** — OpenAI, Anthropic, Google, a ChatGPT subscription, any OpenAI-compatible endpoint or a model running on your machine.
- **MCP mode** — expose the editor's tools to MCP clients such as Claude Code or Codex.
- **Project MCP servers** — connect a project to remote MCP servers (an image generator, for example); the files they return land in the project.
- **Outline tracing (optional)** — trace line art into editable, layered artwork; switch it on under **Agent tools**.
- **Export** — SVG, PNG and layered formats (Photoshop PSD, OpenRaster, Aseprite).
- **Safe by design** — imported SVG never runs scripts; credentials stay in the system's secure storage.

## Download

Get the latest version from the [Releases page](https://github.com/bigclumsypanda/nosvg-app/releases/latest). NoSVG is in beta: every file carries `Beta` in its name.

| System                    | File                                  |
| ------------------------- | ------------------------------------- |
| Windows 10 / 11           | `NoSVG_<version>_Beta_x64-setup.exe`  |
| macOS (Apple Silicon)     | `NoSVG_<version>_Beta_aarch64.dmg`    |
| Linux — any distribution  | `NoSVG_<version>_Beta_amd64.AppImage` |
| Linux — Debian / Ubuntu   | `NoSVG_<version>_Beta_amd64.deb`      |
| Linux — Fedora / openSUSE | `NoSVG_<version>_Beta_x86_64.rpm`     |

The installers are not signed with paid code-signing certificates yet, so your system warns you the first time:

- **Windows:** in "Windows protected your PC", click **More info → Run anyway**. WebView2 is installed automatically if missing.
- **macOS:** drag **NoSVG** into **Applications**, open it, then **System Settings → Privacy & Security → Open Anyway**. If macOS says the app "is damaged", run `xattr -dr com.apple.quarantine /Applications/NoSVG.app` once.
- **Linux:** `chmod +x NoSVG_*_amd64.AppImage` and run it, or install the `.deb`/`.rpm`. NoSVG needs WebKitGTK 4.1 (Ubuntu 22.04, Debian 12, Fedora 36 or newer).

Every release includes `SHA256SUMS` to verify a download. NoSVG updates itself: it downloads new versions in the background, checks them against its signing key, and installs only when you click restart (turn it off in **About → Updates**).

## Getting started

1. Create a project on the start screen, or open a `.nosvg` file.
2. Open **Providers** and add an AI provider: paste an API key, sign in with a subscription, or point NoSVG at a local OpenAI-compatible server.
3. Describe what you need in the chat — for example _"a flat red motorcycle, side view, as a game asset"_ — and refine it with the Inspector, the layer tree or drawing mode.

Projects, chats and settings stay on your computer. Requests go only to the AI provider you configure.

## Build from source

You need Node `>=22.13.0`, pnpm 11.15.1, the Rust toolchain pinned in [`rust-toolchain.toml`](rust-toolchain.toml) and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
corepack enable
pnpm install
pnpm dev        # desktop app (Tauri + Rust + Vite)
pnpm dev:web    # browser only, with a mock native layer (no Rust needed)
pnpm build      # installers for the current system
```

The rules of the codebase are in [`AGENTS.md`](AGENTS.md), and each subsystem is described in [`docs/architecture/`](docs/architecture/).

## Contributing

Bug reports, ideas and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately as described in [SECURITY.md](SECURITY.md). For bugs, the **Error log** under **About** collects details that help a lot.

## Support the project

NoSVG is built by one developer. If it saves you time, you can support its development:

- [Tipeee](https://en.tipeee.com/andriiplaksin/) — one-time or monthly tips
- [Ko-fi](https://ko-fi.com/skystm) — buy a coffee, no account needed
- [Patreon](https://www.patreon.com/cw/SkySTM) — monthly support and development updates

## License

NoSVG is released under the [MIT License](LICENSE.txt). Assets you create with NoSVG belong to you. Licenses of the bundled open-source components are listed in [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt) and in the app under **About**.

The MIT License covers the code. The NoSVG name and logo are not licensed for use by other products: a fork or redistribution that changes the app should use its own name and logo.

Copyright © 2026 Andrii Plaksin.
