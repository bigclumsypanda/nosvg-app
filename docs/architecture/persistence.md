# Persistence (SQLite index)

SQLite is a local index and metadata store, never the canonical copy of artwork. Artwork stays inside `.nosvg` files and remains recoverable if the database is deleted or rebuilt.

- `src/main.tsx` creates one `DatabaseService` (`Application/Persistence/Database/DatabaseServiceFactory.create`) for the app lifetime. React features read it through `PersistenceProvider`/`usePersistence`; application services receive typed repositories by injection. Components never run raw SQL or touch `DatabasePort` directly.
- Layout: `Database/` (service factory), `Repositories/` (one class per repository plus `RepositoriesFactory`), `Models/` (row mappers, SQL step builders), `Migrations/` (`MigrationRunner`), `Recovery/`, `Paths/` (`IndexedPath`), `Config/` (migrations, limits, defaults), `Interfaces/`, `Types/`.
- The Tauri SQL plugin owns the engine; the frontend reaches it through `DatabasePort`, implemented by `Infrastructure/Native/Tauri/Adapters/DatabaseAdapter.ts` and the mock bridge (`node:sqlite`, in memory). Multi-row atomic operations (migrations, project relinking, chat commits) run through the native `db.transaction` command, because the plugin's pool gives no transaction across separate `execute` calls.

## Rules

- The schema is append-only: never edit, reorder or squash a migration in `Application/Persistence/Config/Migrations.ts`. A change is a new `version: N + 1` step, applied atomically and recorded in `schema_migrations` in the same transaction.
- Stable internal ids are identity; paths are mutable observations stored with forward slashes on every platform.
- No secret values anywhere: provider credentials live in the secure store ([credentials.md](credentials.md)). Provider URLs reject embedded credentials and credential-like query parameters.
- Reconciliation marks stale index rows and never deletes artwork or unrelated user content.
