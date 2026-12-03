use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap};
use std::path::Path;

use crate::filesystem::atomic_write;
use crate::format::project::file_types::sha256_hex;
use crate::format::project::open::{open_project, peek_format_version};
use crate::persistence::workspace_files::tests::Scratch;
use crate::persistence::workspace_files::WorkspaceBlobs;

use super::{open_project_file, save_project_file, SaveProjectRequest};

const SVG: &[u8] = br#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"/>"#;

#[derive(Default)]
struct MemoryBlobs(RefCell<HashMap<String, Vec<u8>>>);

impl WorkspaceBlobs for MemoryBlobs {
    fn read(&self, sha256: &str) -> Result<Vec<u8>, String> {
        self.0
            .borrow()
            .get(sha256)
            .cloned()
            .ok_or_else(|| "missing".to_string())
    }

    fn put(&self, sha256: &str, bytes: &[u8]) -> Result<(), String> {
        self.0
            .borrow_mut()
            .insert(sha256.to_string(), bytes.to_vec());

        Ok(())
    }
}

fn request(path: &Path, files_index: Option<String>) -> SaveProjectRequest {
    let manifest = serde_json::json!({
        "format": { "id": "nosvg/project", "version": 2 },
        "project": { "id": "550e8400-e29b-41d4-a716-446655440000", "name": "Site", "createdAt": "2026-09-16T00:00:00Z", "updatedAt": "2026-09-16T00:00:00Z" },
        "packs": [{ "id": "550e8400-e29b-41d4-a716-446655440001", "name": "Main", "frameOrder": [], "settings": {} }],
        "frames": [],
        "projectSettings": {}
    });

    SaveProjectRequest {
        path: path.to_string_lossy().into_owned(),
        revision: 1,
        manifest,
        frames: BTreeMap::new(),
        instructions: None,
        skills_index: None,
        skill_bodies: BTreeMap::new(),
        skill_resources: BTreeMap::new(),
        mcp: None,
        agent_settings: None,
        references: Default::default(),
        files_index,
        source_path: None,
        expected_fingerprint: None,
    }
}

fn logo_id() -> String {
    format!("f{}", &sha256_hex(SVG)[..12])
}

fn logo_index() -> String {
    format!(
        r#"[{{"id":"{}","name":"Logo.svg","type":"image/svg+xml","size":{},"sha256":"{}","addedAt":"2026-10-16T00:00:00Z"}}]"#,
        logo_id(),
        SVG.len(),
        sha256_hex(SVG)
    )
}

fn version_of(path: &Path) -> Option<u32> {
    peek_format_version(&std::fs::read(path).expect("saved"))
}

#[test]
fn a_project_without_files_stays_at_version_two() {
    let folder = Scratch::new("v2");
    let path = folder.0.join("site.nosvg");
    let blobs = MemoryBlobs::default();

    save_project_file(&path, &request(&path, None), &atomic_write, &blobs, None).expect("save");
    let opened = open_project_file(&path, &blobs).expect("open");

    assert_eq!(version_of(&path), Some(2));
    assert_eq!(opened.project.files_index, None);
    assert_eq!(
        opened.project.manifest.format.version, 3,
        "opened projects are current in memory"
    );

    save_project_file(
        &path,
        &request(&path, Some("[]".into())),
        &atomic_write,
        &blobs,
        None,
    )
    .expect("empty library");
    assert_eq!(version_of(&path), Some(2));
}

#[test]
fn workspace_files_survive_save_and_reopen() {
    let folder = Scratch::new("files");
    let path = folder.0.join("site.nosvg");
    let saved_with = MemoryBlobs::default();

    saved_with.put(&sha256_hex(SVG), SVG).expect("stored");

    let saved = save_project_file(
        &path,
        &request(&path, Some(logo_index())),
        &atomic_write,
        &saved_with,
        None,
    )
    .expect("save");
    let elsewhere = MemoryBlobs::default();
    let opened = open_project_file(&path, &elsewhere).expect("open");

    assert!(saved.missing_files.is_empty());
    assert_eq!(version_of(&path), Some(3));
    assert_eq!(opened.project.files_index, Some(logo_index()));
    assert_eq!(elsewhere.read(&sha256_hex(SVG)).expect("restored"), SVG);
}

#[test]
fn a_save_takes_files_from_the_replaced_project_and_reports_files_found_nowhere() {
    let folder = Scratch::new("fallback");
    let path = folder.0.join("site.nosvg");
    let first = MemoryBlobs::default();

    first.put(&sha256_hex(SVG), SVG).expect("stored");
    save_project_file(
        &path,
        &request(&path, Some(logo_index())),
        &atomic_write,
        &first,
        None,
    )
    .expect("first save");

    let empty_store = MemoryBlobs::default();
    let again = save_project_file(
        &path,
        &request(&path, Some(logo_index())),
        &atomic_write,
        &empty_store,
        None,
    )
    .expect("second save");

    assert!(again.missing_files.is_empty());
    assert_eq!(empty_store.read(&sha256_hex(SVG)).expect("taken back"), SVG);

    let other = folder.0.join("copy.nosvg");
    let lost = save_project_file(
        &other,
        &request(&other, Some(logo_index())),
        &atomic_write,
        &MemoryBlobs::default(),
        None,
    )
    .expect("save as");
    let reopened = open_project(&std::fs::read(&other).expect("copy")).expect("open copy");

    assert_eq!(lost.missing_files, vec![logo_id()]);
    assert!(reopened.files.blobs.is_empty());
    assert_eq!(reopened.files.index, Some(logo_index()));
}

#[test]
fn a_save_refuses_an_invalid_file_index() {
    let folder = Scratch::new("invalid");
    let path = folder.0.join("site.nosvg");
    let index = logo_index().replace("Logo.svg", "Logo.png");

    assert!(save_project_file(
        &path,
        &request(&path, Some(index)),
        &atomic_write,
        &MemoryBlobs::default(),
        None,
    )
    .is_err());
    assert!(!path.exists());
}

#[test]
fn save_as_takes_files_missing_or_damaged_here_from_the_source_project() {
    let folder = Scratch::new("save-as");
    let source = folder.0.join("site.nosvg");
    let copy = folder.0.join("copy.nosvg");
    let stored = MemoryBlobs::default();

    stored.put(&sha256_hex(SVG), SVG).expect("stored");
    save_project_file(
        &source,
        &request(&source, Some(logo_index())),
        &atomic_write,
        &stored,
        None,
    )
    .expect("source");

    let damaged = MemoryBlobs::default();

    damaged
        .put(
            &sha256_hex(SVG),
            br#"<svg xmlns="http://www.w3.org/2000/svg"/>"#,
        )
        .expect("damaged copy");

    for store in [MemoryBlobs::default(), damaged] {
        let saved = save_project_file(
            &copy,
            &request(&copy, Some(logo_index())),
            &atomic_write,
            &store,
            Some(&source),
        )
        .expect("save as");
        let reopened = open_project(&std::fs::read(&copy).expect("copy")).expect("open copy");

        assert!(saved.missing_files.is_empty());
        assert_eq!(
            reopened
                .files
                .blobs
                .get(&format!("{}.svg", sha256_hex(SVG))),
            Some(&SVG.to_vec())
        );
        assert_eq!(store.read(&sha256_hex(SVG)).expect("restored"), SVG);
    }
}
