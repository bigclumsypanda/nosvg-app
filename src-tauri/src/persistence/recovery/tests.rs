use super::*;

use crate::security::path_guard::{PathGuard, ScopeKind};
use std::path::{Path, PathBuf};

fn recent_stamp(seconds_ago: i64) -> String {
    let now = crate::persistence::fingerprint::parse_rfc3339_unix(
        &crate::persistence::fingerprint::rfc3339_now(),
    )
    .expect("now");

    crate::persistence::fingerprint::format_rfc3339_unix(now - seconds_ago)
}

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-recovery-{tag}-{}-{}",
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

fn guard_with_app_data(dir: &Path) -> PathGuard {
    PathGuard::new(Some(dir.to_path_buf()), None)
}

fn record(
    document_id: &str,
    revision: u64,
    persisted_revision: u64,
    snapshot_at: &str,
) -> RecoveryRecord {
    RecoveryRecord {
        schema: RECOVERY_SCHEMA_VERSION,
        document_id: document_id.to_string(),
        canonical_path: Some("/some/place/doc.nosvg".to_string()),
        revision,
        persisted_revision,
        saved_at: "2026-09-01T00:00:00Z".to_string(),
        snapshot_at: snapshot_at.to_string(),
        manifest: serde_json::json!({ "format": { "id": "nosvg/document", "version": 1 } }),
        artwork: "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".to_string(),
        preview: None,
        references: BTreeMap::new(),
    }
}

fn recovery_dir_path(guard: &PathGuard) -> PathBuf {
    guard
        .authorize_app_relative("recovery", "test", ScopeKind::AppData)
        .expect("resolve recovery dir")
}

#[test]
fn write_list_round_trip_returns_deterministic_records() {
    let dir = TempDir::new("round-trip");
    let guard = guard_with_app_data(dir.path());

    write_recovery(
        &guard,
        &record(
            "11111111-1111-1111-1111-111111111111",
            5,
            1,
            "2026-09-04T10:00:00Z",
        ),
    )
    .expect("write first");
    write_recovery(
        &guard,
        &record(
            "22222222-2222-2222-2222-222222222222",
            3,
            1,
            "2026-09-04T09:00:00Z",
        ),
    )
    .expect("write second");

    let scan = list_recovery(&guard).expect("list");
    assert!(scan.diagnostics.is_empty(), "{:?}", scan.diagnostics);
    assert_eq!(scan.records.len(), 2);
    let ids: Vec<&str> = scan
        .records
        .iter()
        .map(|r| r.document_id.as_str())
        .collect();
    assert_eq!(
        ids,
        [
            "11111111-1111-1111-1111-111111111111",
            "22222222-2222-2222-2222-222222222222"
        ]
    );
    let first = scan.records.iter().find(|r| r.revision == 5).unwrap();
    assert_eq!(first.persisted_revision, 1);
    assert_eq!(
        first.canonical_path.as_deref(),
        Some("/some/place/doc.nosvg")
    );
}

#[test]
fn corrupted_record_is_quarantined_with_a_diagnostic() {
    let dir = TempDir::new("quarantine");
    let guard = guard_with_app_data(dir.path());

    write_recovery(&guard, &record("aaaa-valid", 2, 1, "2026-09-04T10:00:00Z"))
        .expect("write valid");
    let corrupt = recovery_dir_path(&guard).join("bbbb-corrupt.json");
    std::fs::write(&corrupt, b"{ this is not json ").expect("plant corrupt record");

    let scan = list_recovery(&guard).expect("list must not crash");
    assert_eq!(scan.records.len(), 1);
    assert_eq!(scan.records[0].document_id, "aaaa-valid");
    assert_eq!(scan.diagnostics.len(), 1);
    assert!(
        scan.diagnostics[0].contains("bbbb-corrupt"),
        "diagnostic names the record, not a path: {}",
        scan.diagnostics[0]
    );

    let quarantined = recovery_dir_path(&guard).join("bbbb-corrupt.json.corrupt.json");
    assert!(quarantined.exists(), "corrupt record is moved aside");
    let again = list_recovery(&guard).expect("second list");
    assert!(again.diagnostics.is_empty());
    assert_eq!(again.records.len(), 1);
}

#[test]
fn retire_removes_the_record_after_a_successful_save() {
    let dir = TempDir::new("retire");
    let guard = guard_with_app_data(dir.path());
    let id = "cccc-retire";

    write_recovery(&guard, &record(id, 5, 1, "2026-09-04T10:00:00Z")).expect("write");
    retire_recovery(&guard, id).expect("retire");

    let scan = list_recovery(&guard).expect("list");
    assert!(scan.records.is_empty(), "retired record is gone");
    assert!(scan.diagnostics.is_empty());
}

#[test]
fn a_stale_record_with_equal_revisions_is_never_offered() {
    let dir = TempDir::new("stale");
    let guard = guard_with_app_data(dir.path());
    let id = "dddd-stale";

    write_recovery(&guard, &record(id, 4, 4, "2026-09-04T10:00:00Z")).expect("write");

    let scan = list_recovery(&guard).expect("list");
    let found = scan.records.iter().find(|r| r.document_id == id).unwrap();
    assert_eq!(found.revision, found.persisted_revision);
    assert!(
        found.revision <= found.persisted_revision,
        "equal revisions must never look newer than persisted"
    );
}

#[test]
fn delete_removes_a_record_and_missing_is_not_an_error() {
    let dir = TempDir::new("delete");
    let guard = guard_with_app_data(dir.path());
    let id = "eeee-delete";

    write_recovery(&guard, &record(id, 2, 1, "2026-09-04T10:00:00Z")).expect("write");
    delete_recovery(&guard, id).expect("delete");
    assert!(list_recovery(&guard).expect("list").records.is_empty());

    delete_recovery(&guard, id).expect("deleting a missing record is not an error");
}

#[test]
fn invalid_document_ids_are_rejected_before_any_io() {
    let dir = TempDir::new("invalid-id");
    let guard = guard_with_app_data(dir.path());

    for bad in ["", "a/b", "..", "with space", "nul\0byte"] {
        let mut value = record(bad, 1, 1, "2026-09-04T10:00:00Z");
        value.document_id = bad.to_string();
        assert!(
            matches!(
                write_recovery(&guard, &value),
                Err(RecoveryError::InvalidDocumentId)
            ),
            "id {bad:?} must be rejected"
        );
    }
}

#[test]
fn retention_removes_obsolete_and_aged_records_without_touching_canonicals() {
    let app_data = TempDir::new("retention-app-data");
    let project = TempDir::new("retention-project");
    let guard = guard_with_app_data(app_data.path());

    let canonical = project.path().join("important.nosvg");
    std::fs::write(&canonical, b"canonical bytes").expect("write canonical");

    write_recovery(&guard, &record("obsolete-1", 3, 3, &recent_stamp(3600))).expect("obsolete");
    let over_age = record(
        "over-age-1",
        5,
        1,
        &crate::persistence::fingerprint::format_rfc3339_unix(
            crate::persistence::fingerprint::parse_rfc3339_unix(
                &crate::persistence::fingerprint::rfc3339_now(),
            )
            .unwrap()
                - (MAX_RECOVERY_AGE_SECS + 86_400),
        ),
    );
    write_recovery(&guard, &over_age).expect("over-age");
    write_recovery(&guard, &record("live-1", 5, 1, &recent_stamp(3600))).expect("live");

    let report = run_retention(&guard).expect("retention runs");
    assert_eq!(report.removed, 2);
    assert_eq!(report.remaining, 1);

    let scan = list_recovery(&guard).expect("list");
    let ids: Vec<&str> = scan
        .records
        .iter()
        .map(|r| r.document_id.as_str())
        .collect();
    assert_eq!(ids, ["live-1"]);

    assert_eq!(
        std::fs::read(&canonical).unwrap(),
        b"canonical bytes",
        "canonical documents are never touched by retention"
    );
}

#[test]
fn retention_enforces_the_count_cap() {
    let dir = TempDir::new("retention-count");
    let guard = guard_with_app_data(dir.path());

    for index in 0..(MAX_RECOVERY_RECORDS + 5) {
        let id = format!("doc-{index:04}");
        let now = crate::persistence::fingerprint::parse_rfc3339_unix(
            &crate::persistence::fingerprint::rfc3339_now(),
        )
        .unwrap();
        let snapshot =
            crate::persistence::fingerprint::format_rfc3339_unix(now - (index as i64) * 60);
        write_recovery(&guard, &record(&id, 1, 0, &snapshot)).expect("write");
    }

    let report = run_retention(&guard).expect("retention");
    assert_eq!(report.remaining, MAX_RECOVERY_RECORDS);
    assert_eq!(report.removed, 5);
    assert_eq!(
        list_recovery(&guard).expect("list").records.len(),
        MAX_RECOVERY_RECORDS
    );
}

#[test]
fn retention_ignores_quarantined_files() {
    let dir = TempDir::new("retention-quarantined");
    let guard = guard_with_app_data(dir.path());
    let area = recovery_dir_path(&guard);
    std::fs::create_dir_all(&area).expect("create area");
    std::fs::write(area.join("zzz.json.corrupt.json"), b"garbage").expect("plant quarantine");

    let report = run_retention(&guard).expect("retention");
    assert_eq!(report.removed, 0);
    assert_eq!(report.remaining, 0);
}

#[test]
fn oversize_records_are_rejected_before_touching_disk() {
    let dir = TempDir::new("oversize-record");
    let guard = guard_with_app_data(dir.path());

    let mut value = record("oversize-1", 2, 1, "2026-09-04T10:00:00Z");
    value.artwork = "x".repeat(MAX_RECOVERY_RECORD_BYTES as usize + 1);
    let error = write_recovery(&guard, &value).expect_err("oversize must fail");
    assert!(
        error.to_string().contains("single-record limit"),
        "unexpected error: {error}"
    );
    assert!(
        list_recovery(&guard).expect("list").records.is_empty(),
        "rejected record must not be stored"
    );
}

#[test]
fn malformed_timestamps_and_manifests_are_rejected() {
    let dir = TempDir::new("record-validation");
    let guard = guard_with_app_data(dir.path());

    let mut bad_time = record("bad-time", 2, 1, "not-a-timestamp");
    bad_time.saved_at = "2026-09-01T00:00:00Z".to_string();
    assert!(write_recovery(&guard, &bad_time).is_err());

    let mut bad_saved = record("bad-saved", 2, 1, "2026-09-04T10:00:00Z");
    bad_saved.saved_at = "yesterday".to_string();
    assert!(write_recovery(&guard, &bad_saved).is_err());

    let mut bad_manifest = record("bad-manifest", 2, 1, "2026-09-04T10:00:00Z");
    bad_manifest.manifest = serde_json::json!({ "format": { "id": "other/doc", "version": 1 } });
    assert!(write_recovery(&guard, &bad_manifest).is_err());

    let mut no_envelope = record("no-envelope", 2, 1, "2026-09-04T10:00:00Z");
    no_envelope.manifest = serde_json::json!({ "layers": {} });
    assert!(write_recovery(&guard, &no_envelope).is_err());

    assert!(
        list_recovery(&guard).expect("list").records.is_empty(),
        "invalid records must not be stored"
    );
}

#[test]
fn legitimate_corrupt_suffixed_ids_are_still_offered() {
    let dir = TempDir::new("corrupt-suffix-id");
    let guard = guard_with_app_data(dir.path());

    write_recovery(
        &guard,
        &record("notes.corrupt", 2, 1, "2026-09-04T10:00:00Z"),
    )
    .expect("id ending in .corrupt is legitimate");
    let scan = list_recovery(&guard).expect("list");
    assert_eq!(scan.records.len(), 1);
    assert_eq!(scan.records[0].document_id, "notes.corrupt");
    assert!(scan.diagnostics.is_empty());
}

#[test]
fn repeat_corruption_keeps_both_quarantine_copies() {
    let dir = TempDir::new("quarantine-unique");
    let guard = guard_with_app_data(dir.path());
    let area = recovery_dir_path(&guard);
    std::fs::create_dir_all(&area).expect("create area");

    std::fs::write(area.join("repeat.json"), b"{ not json ").expect("plant corrupt");
    let first = list_recovery(&guard).expect("first list");
    assert_eq!(first.diagnostics.len(), 1);

    std::fs::write(area.join("repeat.json"), b"{ still not json ").expect("plant again");
    let second = list_recovery(&guard).expect("second list");
    assert_eq!(second.diagnostics.len(), 1);

    let quarantined: Vec<String> = std::fs::read_dir(&area)
        .expect("read area")
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name.starts_with("repeat.json."))
        .collect();
    assert_eq!(
        quarantined.len(),
        2,
        "both quarantine copies must survive: {quarantined:?}"
    );
    assert!(!area.join("repeat.json").exists());
}

#[test]
fn retention_orders_by_time_not_by_raw_timestamp_string() {
    let dir = TempDir::new("retention-fractional");
    let guard = guard_with_app_data(dir.path());

    let second = recent_stamp(3600);
    let fractional = second.replace('Z', ".500Z");

    for index in 0..(MAX_RECOVERY_RECORDS + 1) {
        let id = format!("doc-{index:04}");
        let snapshot = if index % 2 == 0 {
            second.clone()
        } else {
            fractional.clone()
        };
        write_recovery(&guard, &record(&id, 1, 0, &snapshot)).expect("write");
    }

    let report = run_retention(&guard).expect("retention");
    assert_eq!(report.removed, 1);
    assert_eq!(report.remaining, MAX_RECOVERY_RECORDS);

    let scan = list_recovery(&guard).expect("list");
    let ids: Vec<&str> = scan
        .records
        .iter()
        .map(|record| record.document_id.as_str())
        .collect();
    assert!(!ids.contains(&"doc-0064"), "largest name evicted: {ids:?}");
    assert!(
        ids.contains(&"doc-0063"),
        "fractional records kept: {ids:?}"
    );
    assert_eq!(ids.len(), MAX_RECOVERY_RECORDS);
}
