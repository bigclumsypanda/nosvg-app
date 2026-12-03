// Paths from document metadata, chat text or model tool arguments are untrusted and must never reach arbitrary disk locations.

use std::collections::HashSet;
use std::path::{Component, Path, PathBuf};

use super::error::{CommandError, SecurityError};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ScopeKind {
    UserSelectedFile,
    UserSelectedDirectory,
    ProjectRoot,
    AppData,
    #[allow(dead_code)]
    AppCache,
}

#[derive(Debug, Default)]
pub struct PathGuard {
    user_selected_files: HashSet<PathBuf>,
    user_selected_directories: HashSet<PathBuf>,
    project_roots: HashSet<PathBuf>,
    app_data_dir: Option<PathBuf>,
    app_cache_dir: Option<PathBuf>,
}

impl PathGuard {
    pub fn new(app_data_dir: Option<PathBuf>, app_cache_dir: Option<PathBuf>) -> Self {
        Self {
            user_selected_files: HashSet::new(),
            user_selected_directories: HashSet::new(),
            project_roots: HashSet::new(),
            app_data_dir: app_data_dir.and_then(|path| canonicalize_existing(&path).ok()),
            app_cache_dir: app_cache_dir.and_then(|path| canonicalize_existing(&path).ok()),
        }
    }

    pub fn register_user_selected_file(&mut self, path: PathBuf) -> Result<PathBuf, CommandError> {
        let resolved = resolve_candidate(&path)?;
        self.user_selected_files.insert(resolved.clone());
        Ok(resolved)
    }

    pub fn register_known_document(&mut self, path: PathBuf) -> Result<PathBuf, CommandError> {
        let resolved = resolve_candidate(&path)?;
        let is_nosvg = resolved
            .extension()
            .and_then(|extension| extension.to_str())
            .is_some_and(|extension| extension.eq_ignore_ascii_case("nosvg"));
        if !resolved.is_file() || !is_nosvg {
            return Err(SecurityError::path_outside_scope(
                "document.register_known",
                &resolved.to_string_lossy(),
                "known document must be an existing .nosvg file",
            )
            .into());
        }
        self.user_selected_files.insert(resolved.clone());
        Ok(resolved)
    }

    pub fn register_dropped_file(
        &mut self,
        path: PathBuf,
        extension: &str,
    ) -> Result<PathBuf, CommandError> {
        let resolved = resolve_candidate(&path)?;
        let has_extension = resolved
            .extension()
            .and_then(|value| value.to_str())
            .is_some_and(|value| value.eq_ignore_ascii_case(extension));
        if !resolved.is_file() || !has_extension {
            return Err(CommandError::service(format!(
                "dropped file must be an existing .{extension} file"
            )));
        }
        self.user_selected_files.insert(resolved.clone());
        Ok(resolved)
    }

    #[allow(dead_code)]
    pub fn register_user_selected_directory(
        &mut self,
        path: PathBuf,
    ) -> Result<PathBuf, CommandError> {
        let resolved = canonicalize_existing(&path)?;
        self.user_selected_directories.insert(resolved.clone());
        Ok(resolved)
    }

    #[allow(dead_code)]
    pub fn register_project_root(&mut self, path: PathBuf) -> Result<PathBuf, CommandError> {
        let resolved = canonicalize_existing(&path)?;
        self.project_roots.insert(resolved.clone());
        Ok(resolved)
    }

    pub fn authorize(
        &self,
        candidate: &str,
        operation: &str,
        allowed: &[ScopeKind],
    ) -> Result<PathBuf, CommandError> {
        if candidate.as_bytes().contains(&0) {
            return Err(SecurityError::path_outside_scope(
                operation,
                candidate,
                "path contains a NUL byte",
            )
            .into());
        }

        let raw = PathBuf::from(candidate);
        if !raw.is_absolute() {
            return Err(SecurityError::path_outside_scope(
                operation,
                candidate,
                "path is not absolute (relative paths from untrusted sources are never opened)",
            )
            .into());
        }
        if raw
            .components()
            .any(|component| matches!(component, Component::ParentDir))
        {
            return Err(SecurityError::path_outside_scope(
                operation,
                candidate,
                "path contains parent traversal ('..')",
            )
            .into());
        }

        let resolved = resolve_candidate(&raw)?;
        for kind in allowed {
            if self.allows(&resolved, *kind) {
                return Ok(resolved);
            }
        }
        Err(SecurityError::path_outside_scope(
            operation,
            candidate,
            "path resolved outside every allowed scope",
        )
        .into())
    }

    pub fn authorize_app_relative(
        &self,
        relative: &str,
        operation: &str,
        kind: ScopeKind,
    ) -> Result<PathBuf, CommandError> {
        let root = match kind {
            ScopeKind::AppData => self.app_data_dir.as_ref(),
            ScopeKind::AppCache => self.app_cache_dir.as_ref(),
            _ => {
                return Err(CommandError::service(format!(
                    "app-relative authorization does not apply to scope {kind:?}"
                )))
            }
        };
        let root = root.ok_or_else(|| {
            CommandError::service(format!(
                "{operation}: app data/cache directory is not initialized"
            ))
        })?;

        if relative.as_bytes().contains(&0) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "path contains a NUL byte",
            )
            .into());
        }
        let raw = PathBuf::from(relative);
        if raw.is_absolute() {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned access requires a relative path",
            )
            .into());
        }
        if raw.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        }) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned path escapes the app directory",
            )
            .into());
        }

        let candidate = root.join(raw);
        let resolved = resolve_candidate(&candidate)?;
        if !resolved.starts_with(root) {
            return Err(SecurityError::path_outside_scope(
                operation,
                relative,
                "app-owned path resolved outside the app directory",
            )
            .into());
        }

        Ok(resolved)
    }

    fn allows(&self, resolved: &Path, kind: ScopeKind) -> bool {
        match kind {
            ScopeKind::UserSelectedFile => {
                self.user_selected_files.iter().any(|file| file == resolved)
            }
            ScopeKind::UserSelectedDirectory => self
                .user_selected_directories
                .iter()
                .any(|root| resolved.starts_with(root)),
            ScopeKind::ProjectRoot => self
                .project_roots
                .iter()
                .any(|root| resolved.starts_with(root)),
            ScopeKind::AppData => self
                .app_data_dir
                .as_ref()
                .is_some_and(|root| resolved.starts_with(root)),
            ScopeKind::AppCache => self
                .app_cache_dir
                .as_ref()
                .is_some_and(|root| resolved.starts_with(root)),
        }
    }
}

fn canonicalize_existing(path: &Path) -> Result<PathBuf, CommandError> {
    std::fs::canonicalize(path).map_err(|error| {
        CommandError::service(format!("cannot canonicalize {}: {error}", path.display()))
    })
}

// Callers must reject `..` beforehand: the re-attached missing suffix is not checked for traversal.
fn resolve_candidate(path: &Path) -> Result<PathBuf, CommandError> {
    match std::fs::symlink_metadata(path) {
        Ok(_) => return canonicalize_existing(path),
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
            return Err(CommandError::service(format!(
                "cannot inspect {}: {error}",
                path.display()
            )))
        }
        Err(_) => {}
    }

    let mut missing: Vec<std::ffi::OsString> = Vec::new();
    let mut ancestor = path;
    loop {
        match std::fs::symlink_metadata(ancestor) {
            Ok(_) => break,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => {
                return Err(CommandError::service(format!(
                    "cannot inspect {}: {error}",
                    ancestor.display()
                )))
            }
        }
        let name = ancestor.file_name().ok_or_else(|| {
            CommandError::service(format!(
                "path {} has no resolvable ancestor",
                path.display()
            ))
        })?;
        missing.push(name.to_os_string());
        ancestor = ancestor.parent().ok_or_else(|| {
            CommandError::service(format!(
                "path {} has no resolvable ancestor",
                path.display()
            ))
        })?;
    }

    let mut resolved = canonicalize_existing(ancestor)?;
    for component in missing.iter().rev() {
        resolved.push(component);
    }
    Ok(resolved)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::security::error::SecurityErrorCode;

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(tag: &str) -> Self {
            let dir = std::env::temp_dir().join(format!(
                "nosvg-path-guard-{tag}-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            std::fs::create_dir_all(&dir).expect("temp dir must be creatable");
            TempDir(dir)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn guard_with_roots(project_roots: &[&Path]) -> PathGuard {
        let mut guard = PathGuard::default();
        for root in project_roots {
            guard
                .register_project_root(root.to_path_buf())
                .expect("register project root");
        }
        guard
    }

    fn assert_outside_scope(result: Result<PathBuf, CommandError>) {
        match result {
            Err(CommandError::Security(security)) => {
                assert_eq!(security.code, SecurityErrorCode::PathOutsideScope);
            }
            other => panic!("expected path.outside_scope, got {other:?}"),
        }
    }

    #[test]
    fn allows_existing_file_inside_project_root() {
        let dir = TempDir::new("allow-inside");
        let file = dir.path().join("icon.svg");
        std::fs::write(&file, "<svg/>").unwrap();

        let guard = guard_with_roots(&[dir.path()]);
        let resolved = guard
            .authorize(
                file.to_str().unwrap(),
                "document.read",
                &[ScopeKind::ProjectRoot],
            )
            .expect("must be allowed");

        assert_eq!(resolved, std::fs::canonicalize(&file).unwrap());
    }

    #[test]
    fn rejects_absolute_path_outside_every_scope() {
        let dir = TempDir::new("reject-outside");
        let guard = guard_with_roots(&[dir.path()]);

        assert_outside_scope(guard.authorize(
            "/etc/passwd",
            "document.read",
            &[ScopeKind::UserSelectedFile, ScopeKind::ProjectRoot],
        ));
    }

    #[test]
    fn rejects_nonexistent_path_outside_every_scope() {
        let dir = TempDir::new("reject-missing-outside");
        let guard = guard_with_roots(&[dir.path()]);

        let outside = std::env::temp_dir()
            .join("nosvg-missing-leaf-xyz")
            .join("evil");
        assert_outside_scope(guard.authorize(
            outside.to_str().unwrap(),
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[test]
    fn rejects_relative_path() {
        let guard = PathGuard::default();
        assert_outside_scope(guard.authorize(
            "relative/path.svg",
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[test]
    fn rejects_parent_traversal() {
        let dir = TempDir::new("traversal");
        let guard = guard_with_roots(&[dir.path()]);

        let traversal = dir.path().join("..").join("..").join("etc").join("passwd");
        assert_outside_scope(guard.authorize(
            traversal.to_str().unwrap(),
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[test]
    fn rejects_nul_byte() {
        let guard = PathGuard::default();
        assert_outside_scope(guard.authorize(
            "/tmp/icon\0.svg",
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlink_escaping_the_project_directory() {
        use std::os::unix::fs::symlink;

        let project = TempDir::new("symlink-project");
        let outside = TempDir::new("symlink-outside");
        let secret = outside.path().join("secret.txt");
        std::fs::write(&secret, "top secret").unwrap();

        let link = project.path().join("looks-innocent.svg");
        symlink(&secret, &link).expect("symlink must be creatable");

        let guard = guard_with_roots(&[project.path()]);
        assert_outside_scope(guard.authorize(
            link.to_str().unwrap(),
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinked_directory_escaping_the_project_directory() {
        use std::os::unix::fs::symlink;

        let project = TempDir::new("symlink-dir-project");
        let outside = TempDir::new("symlink-dir-outside");
        let dir_link = project.path().join("sub");
        symlink(outside.path(), &dir_link).expect("symlink must be creatable");

        let guard = guard_with_roots(&[project.path()]);
        let candidate = dir_link.join("data.nosvg");
        assert_outside_scope(guard.authorize(
            candidate.to_str().unwrap(),
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));
    }

    #[test]
    fn containment_respects_segment_boundaries() {
        let root_a = TempDir::new("boundary-a");
        let root_b = TempDir::new("boundary-a-evil");
        let guard = guard_with_roots(&[root_a.path()]);

        let candidate = root_b.path().join("data.nosvg");
        assert_outside_scope(guard.authorize(
            candidate.to_str().unwrap(),
            "document.read",
            &[ScopeKind::ProjectRoot],
        ));

        let inside = root_a.path().join("data.nosvg");
        guard
            .authorize(
                inside.to_str().unwrap(),
                "document.read",
                &[ScopeKind::ProjectRoot],
            )
            .expect("inside root_a must be allowed");
    }

    #[test]
    fn write_target_inside_root_resolves_to_canonical_parent() {
        let dir = TempDir::new("write-inside");
        let target = dir.path().join("new-dir").join("untitled.nosvg");

        let guard = guard_with_roots(&[dir.path()]);
        let resolved = guard
            .authorize(
                target.to_str().unwrap(),
                "document.write",
                &[ScopeKind::ProjectRoot],
            )
            .expect("write target inside a project root must resolve");

        assert_eq!(
            resolved,
            std::fs::canonicalize(dir.path())
                .unwrap()
                .join("new-dir")
                .join("untitled.nosvg")
        );
    }

    #[test]
    fn user_selected_file_must_match_exactly() {
        let dir = TempDir::new("user-selected");
        let picked = dir.path().join("picked.svg");
        let sibling = dir.path().join("sibling.svg");
        std::fs::write(&picked, "<svg/>").unwrap();
        std::fs::write(&sibling, "<svg/>").unwrap();

        let mut guard = PathGuard::default();
        guard.register_user_selected_file(picked.clone()).unwrap();

        guard
            .authorize(
                picked.to_str().unwrap(),
                "document.open",
                &[ScopeKind::UserSelectedFile],
            )
            .expect("the exact picked file must be allowed");
        assert_outside_scope(guard.authorize(
            sibling.to_str().unwrap(),
            "document.open",
            &[ScopeKind::UserSelectedFile],
        ));
    }

    #[test]
    fn known_document_registration_allows_only_the_registered_file() {
        let dir = TempDir::new("known-document");
        let known = dir.path().join("known.nosvg");
        let sibling = dir.path().join("sibling.nosvg");
        std::fs::write(&known, "document").unwrap();
        std::fs::write(&sibling, "document").unwrap();

        let mut guard = PathGuard::default();
        let resolved = guard
            .register_known_document(known.clone())
            .expect("known document must register");
        assert_eq!(resolved, std::fs::canonicalize(&known).unwrap());
        guard
            .authorize(
                known.to_str().unwrap(),
                "document.reveal_in_folder",
                &[ScopeKind::UserSelectedFile],
            )
            .expect("registered document must be revealable");
        assert_outside_scope(guard.authorize(
            sibling.to_str().unwrap(),
            "document.reveal_in_folder",
            &[ScopeKind::UserSelectedFile],
        ));
    }

    #[test]
    fn known_document_registration_rejects_missing_file_as_outside_scope() {
        let dir = TempDir::new("known-document-missing");
        let missing = dir.path().join("moved.nosvg");
        let mut guard = PathGuard::default();
        assert_outside_scope(guard.register_known_document(missing));
    }

    #[test]
    fn user_selected_directory_allows_files_under_it() {
        let dir = TempDir::new("user-selected-dir");
        let file = dir.path().join("nested").join("a.nosvg");
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(&file, "x").unwrap();

        let mut guard = PathGuard::default();
        guard
            .register_user_selected_directory(dir.path().to_path_buf())
            .unwrap();

        guard
            .authorize(
                file.to_str().unwrap(),
                "document.read",
                &[ScopeKind::UserSelectedDirectory],
            )
            .expect("file under a picked directory must be allowed");
    }

    #[test]
    fn app_relative_rejects_absolute_and_traversal() {
        let dir = TempDir::new("appdata");
        let guard = PathGuard::new(
            Some(dir.path().to_path_buf()),
            Some(dir.path().to_path_buf()),
        );

        assert_outside_scope(guard.authorize_app_relative(
            "/etc/passwd",
            "appdata.read",
            ScopeKind::AppData,
        ));
        assert_outside_scope(guard.authorize_app_relative(
            "../escape.txt",
            "appdata.read",
            ScopeKind::AppData,
        ));
        assert_outside_scope(guard.authorize_app_relative(
            "a/b/../../escape.txt",
            "appdata.read",
            ScopeKind::AppData,
        ));

        let resolved = guard
            .authorize_app_relative("recents/notes.json", "appdata.read", ScopeKind::AppData)
            .expect("relative app path must be allowed");
        let root = std::fs::canonicalize(dir.path()).expect("temp dir must canonicalize");
        assert_eq!(resolved, root.join("recents").join("notes.json"));
    }

    #[test]
    fn app_relative_rejects_nul() {
        let dir = TempDir::new("appdata-nul");
        let guard = PathGuard::new(Some(dir.path().to_path_buf()), None);
        assert_outside_scope(guard.authorize_app_relative(
            "a\0b",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_file_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-symlink-file");
        let outside = TempDir::new("appdata-symlink-file-outside");
        let secret = outside.path().join("secret.json");
        std::fs::write(&secret, "secret").unwrap();
        symlink(&secret, app_data.path().join("settings.json")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()), None);
        assert_outside_scope(guard.authorize_app_relative(
            "settings.json",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_parent_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-symlink-parent");
        let outside = TempDir::new("appdata-symlink-parent-outside");
        std::fs::write(outside.path().join("secret.json"), "secret").unwrap();
        symlink(outside.path(), app_data.path().join("cache")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()), None);
        assert_outside_scope(guard.authorize_app_relative(
            "cache/secret.json",
            "appdata.read",
            ScopeKind::AppData,
        ));
    }

    #[cfg(unix)]
    #[test]
    fn app_relative_rejects_a_symlinked_write_parent_outside_the_app_directory() {
        use std::os::unix::fs::symlink;

        let app_data = TempDir::new("appdata-write-symlink-parent");
        let outside = TempDir::new("appdata-write-symlink-parent-outside");
        symlink(outside.path(), app_data.path().join("exports")).unwrap();

        let guard = PathGuard::new(Some(app_data.path().to_path_buf()), None);
        assert_outside_scope(guard.authorize_app_relative(
            "exports/new.json",
            "appdata.write",
            ScopeKind::AppData,
        ));
    }

    #[test]
    fn scope_kinds_are_operation_specific() {
        let dir = TempDir::new("scope-separation");
        let guard = guard_with_roots(&[dir.path()]);
        let inside = dir.path().join("doc.nosvg");
        std::fs::write(&inside, "x").unwrap();

        assert_outside_scope(guard.authorize(
            inside.to_str().unwrap(),
            "document.read",
            &[ScopeKind::AppData],
        ));
    }
}
