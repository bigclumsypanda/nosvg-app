# NoSVG

**NoSVG** is a desktop, AI-first SVG generator and editor. It is not a conventional vector editor with AI bolted on: people work with semantic layers, groups, parameters, references and chat; the agent works through a compact, structured tool set that inspects and changes only the relevant parts of the SVG.

This file holds the rules for every task. How each subsystem works is in [`docs/architecture/`](docs/architecture/); read the page for the area you touch before changing it.

## Core principles

1. **Asset-first** — transparent by default; no background unless asked for.
2. **Semantic layers** — paths and primitives never create top-level user layers on their own.
3. **The agent edits through tools and stable ids** — targeted operations, never full-document rewrites.
4. **Code is the source of truth** — `artwork.svg` is canonical; metadata augments it and never conflicts.
5. **No executable SVG** — imported and generated SVG is untrusted; no scripts or event handlers.
6. **Reversible** — every change goes through Undo/Redo history.
7. **Local-first** — a project is one portable `.nosvg` file; AI runs against any OpenAI-compatible or built-in provider, local ones included.

## Tech stack

| Layer         | Technology                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------ |
| Desktop shell | Tauri 2 + Rust                                                                             |
| Frontend      | React + TypeScript + Vite, Tailwind                                                        |
| UI            | shadcn/ui, assistant-ui (chat), React Resizable, React Arborist (layer tree), React Moveable |
| AI runtime    | `@earendil-works/pi-agent-core` agent + `@earendil-works/pi-ai` providers in the webview    |
| Storage       | SQLite (index, chat, preferences); artwork is file-backed                                  |
| Rendering     | Browser SVG DOM (interactive), Rust `resvg`/`usvg` (PNG, validation)                       |
| Secrets       | Stronghold vault, its password in the OS keyring                                           |
| Localization  | i18next (English only, extensible)                                                         |

## Commands

- Package manager is **pnpm 11.15.1**, Node `>=22.13.0`. Never use `npm` or `yarn`. Rust is pinned in `rust-toolchain.toml`.
- `pnpm dev` (Tauri + Vite), `pnpm dev:web` (browser + mock native bridge, no Rust), `pnpm build:web`, `pnpm build:no-bundle`. On Linux, `pnpm dev:install-desktop` installs a per-user `.desktop` entry for the dev build.
- Single test file: `pnpm exec vitest run <path>`; single test: add `-t "<name>"`. Coverage: `pnpm test:coverage`.
- `pnpm format` runs **dprint** for TS/JS (`dprint.json`: Allman declaration braces, same-line control flow, always-braced bodies, 200-column lines), then **Prettier** for the rest.

## Quality gates

A change is done when all of these pass locally (CI on pull requests is not switched on yet):

```bash
pnpm check               # typecheck, lint, tests
pnpm check:rust          # cargo fmt --check, clippy -D warnings, cargo test
pnpm knip                # dead files, exports, dependencies (exit 1 = findings)
pnpm format:check        # dprint + Prettier
pnpm check:architecture  # module/class size, file organization, no catch-all folders
```

- TS is strict with `noUnusedLocals`/`noUnusedParameters`, `noUncheckedIndexedAccess` and `verbatimModuleSyntax` (use `import type`). Type-aware ESLint includes `import-x/no-cycle`.
- `pnpm check:module-size` fails on a hand-written module over ~700 lines or a class over 250 lines unless `scripts/module-size-allowlist.json` gives a reason; delete an entry once it no longer applies.
- No `utils`/`helpers`/`common`/`misc`/`services` catch-all folders or files.

## Build traps

- Never run `cargo` while `pnpm dev` is rebuilding: two builds corrupt the incremental artifacts (`rust-lld: undefined hidden symbol`); fix with `cargo clean -p nosvg`.
- The dev server watches only what the app is built from (tests, fixtures, scripts and Markdown are ignored) and Tailwind scans only `src` (`@import "tailwindcss" source("./")`); a Rust change rebuilds and restarts the app.
- Tauri JS packages (`@tauri-apps/*`, pinned with `~`) and their Rust crates move together: `tauri build` refuses mismatched major/minor versions. Tauri 2.13 waits for `tauri-plugin-mcp-bridge` to support it.
- The bundle `identifier` decides where app data and keyring entries live: never change it. Never change the updater public key (`plugins.updater.pubkey`): installed copies accept only packages signed with its private half. See [build-and-release.md](docs/architecture/build-and-release.md).

## Architecture boundaries (lint-enforced)

Top-level modules under `src/`: `Views` (presentation — `Components`/`Containers`/`Pages`/`Hooks`/`Models`/`Providers`/`Layouts`/`Translations`/`Lib`/`Config`), `Application` (use cases + `Ports`), `Domain` (pure model), `Infrastructure` (native, persistence and AI adapters), `Shared` (business-agnostic helpers) and `Composition` (composition root). Folders are PascalCase. Dependencies point `Views → Application → Domain → Shared`, `Composition → Application/Domain/Shared/Infrastructure`, `Infrastructure → Application/Ports/Domain/Shared`.

- `src/Domain/**` is pure TypeScript: no React, Tauri, application, infrastructure, views or composition imports.
- Only `src/Infrastructure/Native/Tauri/**` imports `@tauri-apps/*` or `tauri-plugin-*`; everything else uses the typed `NativeBridge` ports (`src/Application/Ports/**`).
- `src/Views/**` never imports `Infrastructure` or `Composition`; it may read the composition-level context hooks in `src/Views/Providers`. `src/main.tsx` is the only entry that composes `Views` + `Composition`.
- Feature slices inside a Views purpose folder do not import each other's internals; shared work moves to `Application` or `Views/Layouts`.
- Path alias `@/*` → `src/*`.
- Rust (`src-tauri`) holds privileged services only: no agent loop, tool catalog or tool schemas.

## Rules that are easy to break

- **One tool set, two transports.** Agent tools are assembled only in `Application/Agents/Tools/AgentToolSetFactory.ts` (names in `AgentToolNames.ts`) and serve both the chat and the MCP server. Never register a tool in one path only. When the system prompt or turn context changes, update `get_project_context` and the MCP server instructions in the same change. See [agent-tools.md](docs/architecture/agent-tools.md) and [mcp-server.md](docs/architecture/mcp-server.md).
- **Draw order.** Never reorder canonical SVG to express draw order, and never render or export frame artwork without `DrawOrderRendering`. See [editing.md](docs/architecture/editing.md).
- **Sanitize every use.** Imported SVG and project-file SVG stay the user's bytes and are sanitized each time they are used; picture placement goes through `ImageSourcePlacer`.
- **Edit lock.** While an agent works, user edits wait on `ProjectEditLock`; drawing mode refuses agent commits through `TransactionEngine.agentGate`.
- **Secrets.** Provider secrets live only in the Stronghold vault through the Pi `CredentialStore`; never in localStorage, SQLite, project files, chat history or logs. Keyless endpoints never get a fabricated `Authorization` header. See [credentials.md](docs/architecture/credentials.md).
- **Optional agent features** add tools and guidance only while their switch is on (`ExperimentalAgentContributions.ts`), on both transports.

## Backward compatibility

NoSVG has shipped public releases, so people have real projects, settings and chat history on disk. Everything an earlier release wrote must keep working after an update.

- The SQLite schema is append-only: never edit, reorder or squash a migration in `Application/Persistence/Config/Migrations.ts`; add `version: N + 1`. See [persistence.md](docs/architecture/persistence.md).
- `.nosvg` formats change only through new migration steps (`src-tauri/src/format/migrate.rs`, `src-tauri/src/format/project/migrate.rs`); saves write the lowest version that holds the content. See [projects.md](docs/architecture/projects.md).
- Project config, stored preferences, chat records and secure-store entries keep a read path for every previous shape. Persisted keys and wire names are never renamed.
- Never fix a format change by asking people to delete their database, projects or app data.

## Testing

- Frontend tests live in `tests/`, mirroring `src/` (`tests/Application/Chat/…` ↔ `src/Application/Chat/…`); shared setup and fakes in `tests/Support/` (`@test/*`). Never colocate tests under `src/**`.
- `*.test.ts` run in node, `*.test.tsx` in jsdom. Workers run without per-file isolation, so module state survives between files: use unique fixture values; `pnpm test:isolated` rules a leak out.
- `tests/Support/MissingTranslationGuard.ts` fails any test that renders a key the English resources lack.
- Check UI work in the running app: debug builds register `tauri-plugin-mcp-bridge`, which the `tauri-test` MCP server (`@hypothesi/tauri-mcp-server`, see `.mcp.json`) drives. Start `pnpm dev`, call `driver_session` (WebSocket `localhost:9223`), then use the `webview_*` tools.

## UI

shadcn/ui is the base for every surface. Reuse `src/Views/Components/Ui/**`; add missing pieces with `pnpm dlx shadcn@latest add <component>`, then fix its `cn` import to `@/Views/Lib/Cn/cn`, remove a bogus `cn` dependency if one appears, swap icons to the project set and trim unused exports. Hand-written `role="dialog"`/`"menu"`/`"tablist"` markup means a shadcn component is missing. Custom markup is the last resort and still uses semantic tokens.

Third-party UI vendored as source lives in `src/Views/Components/Vendor/<Library>/**`: kept as upstream wrote it (restyling allowed) and exempt from Knip, module size, ESLint and the formatter.

## Code style

- Code in any language follows the `typescript-code-rules` skill; another language adds its own idioms on top.
- Code, comments, tests and docs are in American English (color, gray, canceled, behavior). Other languages appear only as data.
- Comments only where critical: a security reason, a compatibility or data-loss invariant, a platform or library trap, a unit. One dry line; never a retelling of the code or of how it came to be.

## How it works

| Page                                                              | Covers                                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [agent-tools.md](docs/architecture/agent-tools.md)                | the tool set, tool groups, batch edits, edit lock, optional features, outline tracing |
| [mcp-server.md](docs/architecture/mcp-server.md)                  | MCP mode: protocol boundary, MCP-only tools, project lifecycle, shared project servers |
| [agent-library.md](docs/architecture/agent-library.md)            | shared skills and MCP servers, project switches, legacy adoption      |
| [projects.md](docs/architecture/projects.md)                      | project library, recovery, file library, format versions              |
| [editing.md](docs/architecture/editing.md)                        | sorting layers and draw order, drawing mode                           |
| [credentials.md](docs/architecture/credentials.md)                | secure store, OAuth helper boundary, provider registry                |
| [persistence.md](docs/architecture/persistence.md)                | SQLite index, repositories, migrations                                |
| [localization.md](docs/architecture/localization.md)              | i18n rules, missing keys, product terms                               |
| [build-and-release.md](docs/architecture/build-and-release.md)    | versions, release workflow, updater, code signing, notices            |

## Repository map

> Keep this map current when a top-level module or purpose folder changes.

```text
nosvg/
├─ src/
│  ├─ main.tsx                 # entry — the only place composing Views + Composition
│  ├─ Views/                   # Components (Ui = shadcn, Vendor), Containers, Pages, Hooks, Models, Providers, Layouts, Translations, Lib, Config
│  ├─ Application/             # Ports, Agents, Documents, Chat, Mcp, McpServer, Providers, Persistence, Projects, Preferences, Home,
│  │                           # AgentLibrary, Security, Rendering, Editor, Bootstrap, Drawing, Updates, Diagnostics, Errors
│  ├─ Domain/                  # Document, Project, Geometry, Layers, Drawing, Editing, Parameters, Sorting, Transactions
│  ├─ Infrastructure/          # Ai (provider transport), Http (picture downloads), Native/{Tauri,Mock}
│  ├─ Composition/             # NativeBridgeFactory, runtime detection
│  └─ Shared/                  # Language, Lib
├─ src-tauri/src/              # commands/ (IPC), format/ (.nosvg), persistence/, security/ (path guard, vault), render/ (resvg),
│                              # filesystem/, mcp_server/ (rmcp, protocol only), vectorize/ (outline tracing)
├─ tests/                      # Vitest, mirroring src/ + Support/
├─ docs/architecture/          # one page per subsystem
├─ scripts/                    # quality gates, notices, release helpers
├─ fixtures/                   # rendering fixtures
├─ site/                       # landing page, no build: www/ is served by GitHub Pages (pages.yml, on push to site/www), preview.mjs serves it under /nosvg-app/
└─ .agents/skills/, .claude/skills/   # project skills, the same set in both
```
