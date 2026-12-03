// Append-only: version 1 shipped in 0.1.0; never edit, reorder or squash a migration, add version N + 1.

import type { Migration } from "../Interfaces/Migration";

export const SCHEMA_MIGRATIONS_BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`;

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: "baseline: core index, pack-scoped chat with attachment sources, providers with discovery cache",
    up: [
      {
        sql: `
        CREATE TABLE projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          root_path TEXT NOT NULL,
          is_missing INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE documents (
          id TEXT PRIMARY KEY,
          project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
          file_path TEXT NOT NULL,
          file_name TEXT NOT NULL,
          content_fingerprint TEXT,
          size_bytes INTEGER,
          modified_at TEXT,
          is_missing INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          document_title TEXT,
          search_text TEXT NOT NULL DEFAULT ''
        );
      `,
      },
      { sql: `CREATE INDEX idx_documents_project ON documents(project_id);` },
      { sql: `CREATE INDEX idx_documents_file_path ON documents(file_path);` },
      { sql: `CREATE INDEX idx_documents_search_text ON documents(search_text);` },
      {
        sql: `
        CREATE TABLE recents (
          document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
          opened_at TEXT NOT NULL,
          edited_at TEXT,
          open_count INTEGER NOT NULL DEFAULT 1,
          pinned INTEGER NOT NULL DEFAULT 0
        );
      `,
      },
      { sql: `CREATE INDEX idx_recents_opened_at ON recents(opened_at DESC);` },
      {
        sql: `
        CREATE TABLE thumbnails (
          document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
          cache_key TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          stale INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE preferences (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE chat_sessions (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          project_id TEXT,
          pack_id TEXT,
          frame_id TEXT,
          archived_scope TEXT
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_sessions_scope ON chat_sessions(project_id, pack_id, frame_id);` },
      {
        sql: `
        CREATE TABLE chat_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
          role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool')),
          content TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_messages_session ON chat_messages(session_id, created_at);` },
      {
        sql: `
        CREATE TABLE chat_tool_events (
          id TEXT PRIMARY KEY,
          message_id TEXT NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
          tool_name TEXT NOT NULL,
          args TEXT,
          result TEXT,
          created_at TEXT NOT NULL
        );
      `,
      },
      { sql: `CREATE INDEX idx_chat_tool_events_message ON chat_tool_events(message_id);` },
      {
        sql: `
        CREATE TABLE chat_attachment_sources (
          session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
          attachment_id TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('raster', 'svg')),
          media_type TEXT NOT NULL,
          width INTEGER NOT NULL,
          height INTEGER NOT NULL,
          data TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (session_id, attachment_id)
        );
      `,
      },
      {
        sql: `
        CREATE TABLE provider_profiles (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          provider_type TEXT NOT NULL CHECK (
            provider_type IN ('openai', 'anthropic', 'google', 'codex', 'openai-compatible', 'local')
          ),
          base_url TEXT NOT NULL,
          is_default INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `,
      },
      {
        sql: `
        CREATE TABLE provider_models (
          id TEXT PRIMARY KEY,
          profile_id TEXT NOT NULL REFERENCES provider_profiles(id) ON DELETE CASCADE,
          model_id TEXT NOT NULL,
          display_name TEXT,
          context_window INTEGER,
          is_default INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'discovered',
          raw_model_id TEXT,
          discovery_status TEXT NOT NULL DEFAULT 'current',
          owner TEXT,
          metadata_json TEXT,
          capabilities_json TEXT,
          capability_source TEXT NOT NULL DEFAULT 'default',
          discovered_at TEXT,
          last_seen_at TEXT,
          automatic_capabilities_json TEXT,
          capability_overrides_json TEXT,
          capability_provenance_json TEXT,
          capability_last_verified_at TEXT,
          reasoning_json TEXT,
          UNIQUE (profile_id, model_id)
        );
      `,
      },
      { sql: `CREATE INDEX idx_provider_models_profile ON provider_models(profile_id);` },
      { sql: `CREATE INDEX idx_provider_models_discovery_status ON provider_models(profile_id, discovery_status);` },
      {
        sql: `
        CREATE UNIQUE INDEX idx_provider_profiles_one_default
        ON provider_profiles(is_default)
        WHERE is_default = 1;
      `,
      },
      {
        sql: `
        CREATE UNIQUE INDEX idx_provider_models_one_default_per_profile
        ON provider_models(profile_id)
        WHERE is_default = 1;
      `,
      },
      {
        sql: `
        CREATE TABLE provider_model_cache (
          profile_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'never',
          last_attempted_at TEXT,
          last_refreshed_at TEXT,
          error_code TEXT,
          error_message TEXT,
          model_count INTEGER NOT NULL DEFAULT 0
        );
      `,
      },
    ],
  },
  {
    version: 2,
    name: "shared agent library: skills and remote MCP servers defined once for every project",
    up: [
      {
        // `value` has the shape project files carried (shared codec); secrets never land here, only secure-store references.
        sql: `
        CREATE TABLE agent_library (
          kind TEXT NOT NULL CHECK (kind IN ('skill', 'mcp')),
          id TEXT NOT NULL,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (kind, id)
        );
      `,
      },
    ],
  },
];

export const CURRENT_SCHEMA_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]!.version;
