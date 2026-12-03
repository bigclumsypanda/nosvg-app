# Contributing to NoSVG

Bug reports, ideas and pull requests are welcome. This page covers setup, what a change must pass and how it is reviewed.

## Before you start

- **Bugs and ideas:** open an issue with the matching template. Search first; a thumbs-up on an existing issue helps more than a duplicate.
- **Larger changes** (a new tool, a new panel, a format change): open an issue first and describe the plan.
- **Security issues:** never in public, see [SECURITY.md](SECURITY.md).

## Setup

You need Node `>=22.13.0`, [pnpm](https://pnpm.io) 11.15.1 (never `npm` or `yarn`), the Rust toolchain pinned in [`rust-toolchain.toml`](rust-toolchain.toml) and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
corepack enable
pnpm install
pnpm dev        # the desktop app
pnpm dev:web    # the interface in a browser with a mock native layer (no Rust needed)
```

## Where things are

- [`AGENTS.md`](AGENTS.md) holds the project's rules: architecture boundaries, code style and the traps that are easy to fall into. It is written for people and AI coding agents alike; read it before your first change.
- [`docs/architecture/`](docs/architecture/) explains each subsystem.
- `src/` is the TypeScript app in layers (`Views → Application → Domain → Shared`, enforced by ESLint), `src-tauri/` the Rust side, `tests/` the frontend tests mirroring `src/`.

## Quality gates

A change is ready when all of these pass locally:

```bash
pnpm check               # typecheck, lint, tests
pnpm check:rust          # cargo fmt --check, clippy -D warnings, cargo test
pnpm knip                # no dead files, exports or dependencies
pnpm format:check        # dprint for TS/JS, Prettier for the rest
pnpm check:architecture  # module/class size, file organization, skill folders in sync
```

- Never run `cargo` while `pnpm dev` is rebuilding.
- Tests go in `tests/`, mirroring the path of the code under `src/`.
- Every user-facing string goes through i18next (`src/Views/Translations`).
- Projects, settings and chats written by released versions must keep working: migrations are append-only.

## Pull requests

- One topic per pull request; keep unrelated refactors out.
- The title says what changes, as a plain statement ("Layers keep their color when moved between frames").
- Describe how you tested it and on which system; add a screenshot for UI changes.
- By contributing you agree that your contribution is licensed under the [MIT License](LICENSE.txt).

## AI coding agents

Contributions made with AI coding agents are welcome. The repository is set up for them: `AGENTS.md` (read by Codex, Copilot, opencode and others; `CLAUDE.md` imports it for Claude Code) and project skills in `.agents/skills` and `.claude/skills`. You stay responsible for every line: read and run what the agent wrote before opening the pull request.
