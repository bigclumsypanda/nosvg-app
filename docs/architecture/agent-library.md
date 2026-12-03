# Shared agent library

Skills and remote MCP servers are defined once for the whole app (`AgentLibraryStore` over the SQLite `agent_library` table, migration 2) and managed from the Home screen and from a project's Agent tab alike — the same `ProjectSkillsSection`/`ProjectMcpSection` components, told apart only by their `scopeId` (`AGENT_LIBRARY_SCOPE_ID` on Home).

- A project stores only its switches (`ProjectAgentConfiguration.librarySwitches`, `agent/settings.json` keys `librarySkills`/`libraryMcpServers`), and only where they differ from the entry's library default. Switching is one project Undo step; editing an entry changes it everywhere (no project Undo).
- `LibrarySkillRepository`/`LibraryMcpServerRepository` implement the repository ports, so `ProjectSkillStore`, `ProjectMcpService`, runtime resources and diagnostics do not know about the library.
- Projects saved by 0.2.x and earlier keep skills and servers inside the file. Opening one moves them into the library (`LegacyAgentResourceAdoption`, an `OpenedProjectPreparer` run before the project becomes the clean baseline): ids are kept, moved entries default to off for other projects, and the project gets switches matching what its file said.
