# Projects and files

## Project library

Every project is a `.nosvg` file from its first moment: a new, imported or staged project (`ProjectFileServiceFactory.placeInLibrary`) gets a file in the project library and autosaves from then on.

- The library is a plain folder: `Documents/NoSVG`, else `<app data>/projects` where there is no documents folder (`persistence/project_library.rs`).
- `project_library.reserve` names the file after the project: characters Windows forbids and control characters become spaces, device names (`CON`, `NUL`, …) get a suffix, the stem is cut to 120 characters, and a taken name gets a number (`Poster.nosvg`, `Poster 2.nosvg`; compared without case; names handed out this session stay taken). The path is admitted like a dialog pick and nothing is written until the first save.
- Renaming a project never renames its file. Save As puts the project wherever the user picks; its library file stays.
- Without a library (no folder can be made) a project stays unsaved and its recovery snapshot keeps the work.

## Recovery

Recovery snapshots are crash safety only and are never offered on Home. On Home, `HomeService.adoptRecoveredProjects` (`ProjectRecoveryAdoption`) silently turns every snapshot left by builds before the library into a library project: a never-saved project under its own id, a saved project's unwritten changes as a copy, never over its file. Adoption runs one at a time and is safe to repeat: the copy's id is derived from its snapshot (`RecoveryCopyId`), the recents learn a project before its file is written, and the snapshot is deleted last.

## File library

A project keeps pictures (PNG, JPEG, WebP, GIF, SVG) and small documents (PDF, TXT, Markdown, CSV, JSON) inside the `.nosvg` (format v3).

- `files/index.json` lists `{ id, name, type, size, sha256, addedAt }`. The id is `f` + the first 12+ hex characters of the file's SHA-256, so a deleted file's id never names other content. Names are unique and keep their type's extension; the same bytes are one file. `files/<sha256>.<ext>` holds the bytes, hashed and typed by content on open (a declared file may be absent).
- Bytes never cross IPC on save: `project_files.import`/`pick`/`import_dropped` put them in the native content-addressed store `<app data>/project-files` (`WorkspaceFileStore`, unused copies pruned after 60 days). A save embeds them from there or from the file it replaces; a file found in neither stays declared and is reported as `missingFiles`. An open puts them back, `project_files.read` returns raw bytes, and recovery snapshots carry only the index. Dropped files are imported only from the paths of the window's last native drop (`DroppedPaths`).
- `WorkspaceFileService` (`Application/Projects/Files`) adds, renames and removes files as one project transaction (one Undo step) per batch through `WorkspaceFileEdits`. SVG bytes stay the user's original and are sanitized on every use.
- The **Files** tab (`Containers/Files`, controller `useWorkspaceFiles`) is a file-manager grid: drop on `data-file-drop="files"`, paste, picker; selection by click, Ctrl/Shift and a rubber band (`useWorkspaceFileMarquee` over viselect); tile size slider and Ctrl+wheel; preview, rename, delete, place in the current frame, mention in chat. Tile size and the chat attachment switch are `AppPreferenceValue.filesPage`.
- `WorkspaceFileReader` reads a file the way a model takes it (picture derivative, sanitized SVG with a rendered preview, document text in parts).
- Files are mentionable as `:file[name]{name=<id>}` (`FileMentionProvider`). The turn context names only the files a message mentions (the agent searches the library with `list_project_files`), and mentioned pictures travel with the turn within the image budget.

## Formats and compatibility

- `.nosvg` documents keep sequential, in-memory format migrations (`src-tauri/src/format/migrate.rs`). The outer project format has its own chain (`src-tauri/src/format/project/migrate.rs`, v2 → v3 adds the file library).
- Saves write the lowest version that holds the content (`lowest_format_version`; TS `ProjectManifestMapper`), so a project without files stays readable by 0.1.x builds.
