use std::path::Path;

use super::*;
use crate::filesystem;
use crate::format::document::{open, OpenResult};
use crate::format::error::WarningCode;
use crate::format::fixtures;
use crate::persistence::fingerprint::fingerprint_file;
use crate::security::path_guard::{PathGuard, ScopeKind};
use std::path::PathBuf;

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-store-{tag}-{}-{}",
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

fn guard_for(dir: &Path) -> PathGuard {
    let mut guard = PathGuard::default();
    guard
        .register_project_root(dir.to_path_buf())
        .expect("register project root");
    guard
}

fn canonical(dir: &Path, name: &str) -> PathBuf {
    std::fs::canonicalize(dir).expect("dir exists").join(name)
}

fn authorize(guard: &PathGuard, path: &Path) -> PathBuf {
    guard
        .authorize(
            path.to_str().expect("utf8 path"),
            "document.test",
            &[ScopeKind::ProjectRoot],
        )
        .expect("path must be authorized")
}

fn write_fixture(path: &Path, bytes: &[u8]) {
    std::fs::write(path, bytes).expect("write fixture");
}

fn read(path: &Path) -> Vec<u8> {
    std::fs::read(path).expect("read file")
}

fn save_request_from_opened(
    opened: &OpenedDocument,
    path: &Path,
    revision: u64,
) -> SaveDocumentRequest {
    let manifest = opened
        .document
        .manifest
        .clone()
        .expect("current document carries a manifest");
    SaveDocumentRequest {
        path: path.to_string_lossy().into_owned(),
        revision,
        manifest: serde_json::to_value(&manifest).expect("manifest serializes"),
        artwork: opened.document.artwork.clone().expect("artwork present"),
        preview: opened.document.preview.clone(),
        references: opened.document.references.clone(),
        expected_fingerprint: None,
    }
}

fn open_write_mode(guard: &PathGuard, path: &Path) -> OpenedDocument {
    let resolved = authorize(guard, path);
    match open_document(&resolved) {
        Ok(opened) => {
            assert_eq!(opened.mode, OpenMode::ReadWrite);
            opened
        }
        Err(error) => panic!("expected open to succeed, got {error}"),
    }
}

fn assert_save_io(error: &DocumentStoreError, io_kind: &str) {
    match error {
        DocumentStoreError::SaveIo {
            io_kind: actual, ..
        } => assert_eq!(actual, io_kind, "unexpected save io_kind: {error}"),
        other => panic!("expected SaveIo, got {other:?}"),
    }
}

#[test]
fn save_io_serializes_io_kind_camel_case_for_the_ipc_contract() {
    let error =
        DocumentStoreError::save_io(&io::Error::new(io::ErrorKind::PermissionDenied, "denied"));
    let value = serde_json::to_value(&error).expect("serializes");
    assert_eq!(value["kind"], "save_io");
    assert_eq!(
        value["ioKind"], "permission_denied",
        "frontend reads camelCase ioKind: {value}"
    );
}

#[test]
fn open_round_trip_preserves_semantic_state() {
    let dir = TempDir::new("open-state");
    let file = canonical(dir.path(), "house.nosvg");
    write_fixture(&file, &fixtures::realistic_nested());

    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);

    assert_eq!(opened.mode, OpenMode::ReadWrite);
    assert!(opened.document.warnings.is_empty(), "fixture opens clean");
    let manifest = opened.document.manifest.expect("manifest present");
    assert_eq!(manifest.document.name, "House");
    assert_eq!(manifest.layers.len(), 6);
    assert!(opened
        .document
        .artwork
        .as_deref()
        .unwrap()
        .contains("data-nosvg-id=\"wall\""));
    assert!(opened
        .document
        .preview
        .as_deref()
        .unwrap()
        .starts_with(&[0x89, b'P', b'N', b'G']));
    assert_eq!(
        opened.document.references["photo.bin"],
        fixtures::REFERENCE_BYTES
    );
}

#[test]
fn save_reopen_preserves_canonical_semantic_state() {
    let dir = TempDir::new("save-reopen");
    let file = canonical(dir.path(), "house.nosvg");
    write_fixture(&file, &fixtures::realistic_nested());

    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let manifest_before = opened.document.manifest.clone().expect("manifest");
    let artwork_before = opened.document.artwork.clone().expect("artwork");

    let target = canonical(dir.path(), "house-copy.nosvg");
    let request = save_request_from_opened(&opened, &target, 7);
    let saved = save_document(
        &authorize(&guard, &target),
        &request,
        &filesystem::atomic_write,
    )
    .expect("save succeeds");
    assert_eq!(saved.revision, 7);
    assert_eq!(saved.path, target.to_string_lossy());
    assert!(saved.size_bytes > 0);

    let reopened = open_write_mode(&guard, &target);
    assert_eq!(reopened.document.manifest, Some(manifest_before));
    assert_eq!(reopened.document.artwork, Some(artwork_before));
    assert_eq!(reopened.document.references, opened.document.references);
    assert_eq!(reopened.document.preview, opened.document.preview);
    assert!(
        reopened.document.warnings.is_empty(),
        "committed container opens clean"
    );
}

#[test]
fn failed_save_never_reports_success_or_advances_revision() {
    let dir = TempDir::new("failed-save-revision");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 3);

    let failing: &CommitFn<'_> = &|_, _| {
        Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "injected failure",
        ))
    };
    assert!(save_document(&authorize(&guard, &file), &request, failing).is_err());
    assert_eq!(read(&file), fixtures::minimal_valid());
}

#[test]
fn save_failure_before_temp_leaves_canonical_intact() {
    let dir = TempDir::new("fail-before-temp");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 1);

    let failing: &CommitFn<'_> = &|_, _| {
        Err(io::Error::new(
            io::ErrorKind::StorageFull,
            "injected: no space for the temp file",
        ))
    };
    let error = save_document(&authorize(&guard, &file), &request, failing).unwrap_err();
    assert_save_io(&error, "storage_full");
    assert_eq!(
        read(&file),
        fixtures::minimal_valid(),
        "canonical untouched"
    );
}

#[test]
fn save_failure_during_serialize_leaves_canonical_intact() {
    let dir = TempDir::new("fail-during-serialize");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let mut request = save_request_from_opened(&opened, &file, 1);
    request.manifest["document"]["uuid"] = serde_json::json!("not-a-uuid");

    let error = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .unwrap_err();
    assert!(
        matches!(error, DocumentStoreError::SchemaError { .. }),
        "expected schema error, got {error:?}"
    );
    assert_eq!(
        read(&file),
        fixtures::minimal_valid(),
        "canonical untouched"
    );
}

#[test]
fn save_failure_before_replace_leaves_canonical_intact() {
    let dir = TempDir::new("fail-before-replace");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 1);

    let target = authorize(&guard, &file);
    let injected_target = target.clone();
    let commit_closure = move |_path: &Path, bytes: &[u8]| -> io::Result<()> {
        let temp = injected_target.with_file_name("injected.tmp");
        std::fs::write(&temp, bytes)?;
        Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "injected: rename refused (file lock)",
        ))
    };
    let commit: &CommitFn<'_> = &commit_closure;
    let error = save_document(&target, &request, &commit).unwrap_err();
    assert_save_io(&error, "permission_denied");
    assert_eq!(
        read(&file),
        fixtures::minimal_valid(),
        "canonical untouched"
    );
}

#[test]
fn save_failure_during_replace_keeps_a_complete_file() {
    let dir = TempDir::new("fail-during-replace");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 2);

    let target = authorize(&guard, &file);
    let commit_closure = move |path: &Path, bytes: &[u8]| -> io::Result<()> {
        let temp = path.with_file_name("injected.tmp");
        std::fs::write(&temp, bytes)?;
        std::fs::rename(&temp, path)?;
        Err(io::Error::other(
            "injected: directory fsync failed after rename",
        ))
    };
    let commit: &CommitFn<'_> = &commit_closure;
    let error = save_document(&target, &request, &commit).unwrap_err();
    assert_save_io(&error, "other");

    let committed = read(&file);
    let reopened = open(&committed).expect("committed file must open");
    assert!(matches!(reopened, OpenResult::Current(_)));
    assert_eq!(
        reopened.mode(),
        OpenMode::ReadWrite,
        "committed file is a current-version document"
    );
}

#[test]
fn disk_full_like_commit_failure_is_reported_structured() {
    let dir = TempDir::new("disk-full");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 1);

    let failing: &CommitFn<'_> = &|_, _| {
        Err(io::Error::new(
            io::ErrorKind::StorageFull,
            "no space left on device",
        ))
    };
    let error = save_document(&authorize(&guard, &file), &request, failing).unwrap_err();
    assert_save_io(&error, "storage_full");
    assert_eq!(read(&file), fixtures::minimal_valid());
}

#[cfg(unix)]
#[test]
fn read_only_target_directory_fails_with_structured_error() {
    use std::os::unix::fs::PermissionsExt;

    if unsafe { libc::geteuid() } == 0 {
        eprintln!("skipping: running as root, permission bits are not enforced");
        return;
    }

    let dir = TempDir::new("read-only-dir");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 1);

    std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(0o555))
        .expect("make directory read-only");
    let result = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    );
    std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(0o755))
        .expect("restore directory permissions");

    let error = result.unwrap_err();
    assert_save_io(&error, "permission_denied");
    assert_eq!(
        read(&file),
        fixtures::minimal_valid(),
        "canonical untouched"
    );
}

#[test]
fn future_version_opens_read_only_and_is_never_saved_over() {
    let dir = TempDir::new("future-version");
    let file = canonical(dir.path(), "future.nosvg");
    write_fixture(&file, &fixtures::unknown_future_version());
    let guard = guard_for(dir.path());
    let resolved = authorize(&guard, &file);

    let opened = open_document(&resolved).expect("future version opens read-only");
    assert_eq!(opened.mode, OpenMode::ReadOnly);
    assert_eq!(opened.document.version, 99);
    assert!(opened.document.manifest.is_none(), "no schema validation");
    assert!(opened
        .document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::FutureVersionReadOnly));

    let request = SaveDocumentRequest {
        path: file.to_string_lossy().into_owned(),
        revision: 1,
        manifest: serde_json::json!({ "format": { "id": crate::format::FORMAT_ID, "version": 99 } }),
        artwork: "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".into(),
        preview: None,
        references: BTreeMap::new(),
        expected_fingerprint: None,
    };
    let error = save_document(&resolved, &request, &filesystem::atomic_write).unwrap_err();
    assert!(
        matches!(error, DocumentStoreError::SchemaError { .. }),
        "future-version save must be rejected, got {error:?}"
    );
    assert_eq!(
        read(&file),
        fixtures::unknown_future_version(),
        "not downgraded"
    );
}

#[test]
fn current_content_never_overwrites_a_future_canonical_file() {
    let dir = TempDir::new("future-overwrite");
    let file = canonical(dir.path(), "future.nosvg");
    write_fixture(&file, &fixtures::unknown_future_version());
    let guard = guard_for(dir.path());

    let current = canonical(dir.path(), "current.nosvg");
    write_fixture(&current, &fixtures::minimal_valid());
    let opened = open_write_mode(&guard, &current);
    let mut request = save_request_from_opened(&opened, &file, 2);
    request.path = file.to_string_lossy().into_owned();

    let error = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .unwrap_err();
    assert!(
        matches!(error, DocumentStoreError::SelfValidation { .. }),
        "overwriting a future file must be a SelfValidation error, got {error:?}"
    );
    assert_eq!(
        read(&file),
        fixtures::unknown_future_version(),
        "future canonical file untouched"
    );
}

#[test]
fn invalid_archive_open_reports_structured_error() {
    let dir = TempDir::new("invalid-archive");
    let file = canonical(dir.path(), "broken.nosvg");
    write_fixture(&file, b"this is not a zip container");
    let guard = guard_for(dir.path());
    let resolved = authorize(&guard, &file);

    match open_document(&resolved) {
        Err(DocumentStoreError::InvalidArchive { .. }) => {}
        other => panic!("expected InvalidArchive, got {other:?}"),
    }
    assert_eq!(read(&file), b"this is not a zip container");
}

#[test]
fn inconsistent_viewbox_request_self_heals_on_reopen() {
    let dir = TempDir::new("viewbox-reconcile");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let mut request = save_request_from_opened(&opened, &file, 1);
    request.manifest["canvas"]["viewBox"]["width"] = serde_json::json!(200.0);

    save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .expect("self-validation accepts a reconcilable document");

    let reopened = open_write_mode(&guard, &file);
    assert!(reopened
        .document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::ViewBoxMismatch));
    assert_eq!(
        reopened
            .document
            .manifest
            .as_ref()
            .unwrap()
            .canvas
            .view_box
            .width,
        100.0
    );
}

#[test]
fn oversized_file_open_fails_before_container_parsing() {
    let dir = TempDir::new("oversized-open");
    let file = canonical(dir.path(), "huge.nosvg");
    let bytes = vec![0_u8; crate::format::MAX_ARCHIVE_BYTES + 1];
    write_fixture(&file, &bytes);
    let guard = guard_for(dir.path());
    let resolved = authorize(&guard, &file);

    match open_document(&resolved) {
        Err(DocumentStoreError::OpenIo { .. }) => {}
        other => panic!("expected OpenIo for the size-bounded read, got {other:?}"),
    }
}

#[test]
fn save_to_a_vanished_parent_fails_without_creating_directories() {
    let dir = TempDir::new("vanished-parent");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 1);

    let missing = canonical(dir.path(), "gone/subdir/doc.nosvg");
    let resolved = authorize(&guard, &missing);
    let error = save_document(&resolved, &request, &filesystem::atomic_write).unwrap_err();
    assert_save_io(&error, "not_found");
    assert!(
        !missing.exists(),
        "a vanished parent must not be recreated by save"
    );
    assert_eq!(read(&file), fixtures::minimal_valid());
}

#[test]
fn open_returns_the_external_fingerprint() {
    let dir = TempDir::new("open-fingerprint");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());

    let opened = open_write_mode(&guard, &file);
    let on_disk = fingerprint_file(&file).expect("fingerprint the file");
    assert!(
        opened.fingerprint.matches(&on_disk),
        "open must return the on-disk fingerprint"
    );
    assert!(!opened.fingerprint.sha256.is_empty());
}

#[test]
fn external_modification_between_load_and_save_blocks_overwrite() {
    let dir = TempDir::new("external-modify");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);

    let mut request = save_request_from_opened(&opened, &file, 2);
    request.expected_fingerprint = Some(opened.fingerprint.clone());

    write_fixture(&file, &fixtures::realistic_nested());

    let error = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .unwrap_err();
    match error {
        DocumentStoreError::ExternalConflict { .. } => {}
        other => panic!("expected ExternalConflict, got {other:?}"),
    }
    assert_eq!(read(&file), fixtures::realistic_nested());
}

#[test]
fn deleted_or_moved_canonical_is_reported_as_target_missing() {
    let dir = TempDir::new("target-missing");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);

    let mut request = save_request_from_opened(&opened, &file, 2);
    request.expected_fingerprint = Some(opened.fingerprint.clone());

    std::fs::remove_file(&file).expect("remove canonical");

    let error = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .unwrap_err();
    match error {
        DocumentStoreError::TargetMissing { message } => {
            assert!(message.contains("Save As"), "hint offered: {message}")
        }
        other => panic!("expected TargetMissing, got {other:?}"),
    }
    assert!(!file.exists(), "a deleted canonical must not be recreated");
}

#[test]
fn save_without_expected_fingerprint_skips_the_conflict_check() {
    let dir = TempDir::new("no-expected-fingerprint");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);

    let target = canonical(dir.path(), "copy.nosvg");
    let request = save_request_from_opened(&opened, &target, 1);
    save_document(
        &authorize(&guard, &target),
        &request,
        &filesystem::atomic_write,
    )
    .expect("new-target save succeeds without a fingerprint check");
}

#[test]
fn save_records_the_committed_fingerprint() {
    let dir = TempDir::new("committed-fingerprint");
    let file = canonical(dir.path(), "doc.nosvg");
    write_fixture(&file, &fixtures::minimal_valid());
    let guard = guard_for(dir.path());
    let opened = open_write_mode(&guard, &file);
    let request = save_request_from_opened(&opened, &file, 3);

    let saved = save_document(
        &authorize(&guard, &file),
        &request,
        &filesystem::atomic_write,
    )
    .expect("save succeeds");
    let on_disk = fingerprint_file(&file).expect("fingerprint the committed file");
    assert!(
        saved.fingerprint.matches(&on_disk),
        "save returns the fingerprint of the file it wrote"
    );
    let mut verified = request;
    verified.expected_fingerprint = Some(saved.fingerprint.clone());
    save_document(
        &authorize(&guard, &file),
        &verified,
        &filesystem::atomic_write,
    )
    .expect("a save verified against the recorded fingerprint succeeds");
}
