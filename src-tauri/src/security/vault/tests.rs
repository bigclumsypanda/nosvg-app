use super::*;

use std::path::PathBuf;

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-vault-{tag}-{}-{}",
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

struct FixedPasswordSource(Zeroizing<String>);

impl FixedPasswordSource {
    fn new(password: &str) -> Self {
        Self(Zeroizing::new(password.to_string()))
    }
}

impl VaultPasswordSource for FixedPasswordSource {
    fn get_or_create(&self) -> Result<Zeroizing<String>, CommandError> {
        let value: String = self.0.clone().to_string();
        Ok(Zeroizing::new(value))
    }
}

struct FailingPasswordSource;

impl VaultPasswordSource for FailingPasswordSource {
    fn get_or_create(&self) -> Result<Zeroizing<String>, CommandError> {
        Err(CommandError::from(SecurityError::secure_store_unavailable(
            "secure.vault.unlock",
            "no OS keyring backend is available",
        )))
    }
}

fn test_paths(dir: &Path) -> VaultPaths {
    resolve_vault_paths(dir)
}

fn command_code(error: CommandError) -> String {
    match error {
        CommandError::Security(security) => security.code.to_string(),
        CommandError::Service(_) => "service".to_string(),
        CommandError::Render(_) => "render".to_string(),
    }
}

fn must_fail(state: &SecureVaultState, paths: &VaultPaths, message: &str) -> CommandError {
    match state.ensure_unlocked(paths) {
        Ok(_) => panic!("{message}"),
        Err(error) => error,
    }
}

#[test]
fn vault_paths_live_under_a_dedicated_stronghold_directory() {
    let paths = test_paths(Path::new("/app/data"));
    assert_eq!(paths.stronghold_dir, Path::new("/app/data/stronghold"));
    assert_eq!(
        paths.vault_path,
        Path::new("/app/data/stronghold/vault.hold")
    );
    assert_eq!(paths.salt_path, Path::new("/app/data/stronghold/salt.bin"));
}

#[test]
fn set_get_delete_lifecycle_within_one_unlocked_vault() {
    let dir = TempDir::new("lifecycle");
    let paths = test_paths(dir.path());
    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));

    let vault = state.ensure_unlocked(&paths).expect("unlock succeeds");
    vault
        .set_provider_credential("profile-1", b"sk-secret")
        .expect("set succeeds");
    assert_eq!(
        vault
            .get_provider_credential("profile-1")
            .expect("get succeeds"),
        Some(b"sk-secret".to_vec())
    );
    assert_eq!(vault.get_provider_credential("missing").unwrap(), None);

    vault
        .delete_provider_credential("profile-1")
        .expect("delete succeeds");
    assert_eq!(vault.get_provider_credential("profile-1").unwrap(), None);
}

#[test]
fn restart_reopens_the_snapshot_and_the_secret_still_works() {
    let dir = TempDir::new("restart");
    let paths = test_paths(dir.path());

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).expect("first unlock");
        vault
            .set_provider_credential("profile-1", b"sk-persisted")
            .expect("set + save");
    }

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).expect("re-unlock");
    assert_eq!(
        vault.get_provider_credential("profile-1").unwrap(),
        Some(b"sk-persisted".to_vec())
    );
}

#[test]
fn an_unreadable_snapshot_is_archived_and_a_fresh_vault_is_created() {
    let dir = TempDir::new("wrong-key");
    let paths = test_paths(dir.path());

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).expect("first unlock");
        vault
            .set_provider_credential("profile-1", b"sk-secret")
            .unwrap();
    }

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "a-different-password",
    )));
    let vault = state
        .ensure_unlocked(&paths)
        .expect("an unreadable vault must recover with a fresh snapshot");
    assert_eq!(
        vault.get_provider_credential("profile-1").unwrap(),
        None,
        "a fresh vault no longer carries the old credential"
    );

    let archived: Vec<String> = std::fs::read_dir(&paths.stronghold_dir)
        .unwrap()
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name.contains(".unreadable-"))
        .collect();
    assert!(
        archived
            .iter()
            .any(|name| name.starts_with(VAULT_FILE_NAME)),
        "the unreadable snapshot must be archived, not deleted: {archived:?}"
    );
}

#[test]
fn a_malformed_salt_file_is_archived_and_the_vault_recovers() {
    let dir = TempDir::new("bad-salt");
    let paths = test_paths(dir.path());
    std::fs::create_dir_all(&paths.stronghold_dir).unwrap();
    std::fs::write(&paths.salt_path, b"too-short").unwrap();

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    state
        .ensure_unlocked(&paths)
        .expect("a malformed salt must be archived, not brick the vault");
    assert_eq!(
        std::fs::metadata(&paths.salt_path).unwrap().len(),
        KEY_LENGTH as u64,
        "a well-formed salt replaces the malformed one"
    );
}

#[test]
fn an_unavailable_keyring_is_a_clear_store_error_not_a_panic() {
    let dir = TempDir::new("no-keyring");
    let paths = test_paths(dir.path());
    let state = SecureVaultState::with_password_source(Box::new(FailingPasswordSource));

    let error = must_fail(&state, &paths, "unavailable keyring must be reported");
    assert_eq!(command_code(error), "secure.store_unavailable");
}

#[test]
fn unsaved_changes_leave_the_previous_committed_secret_usable() {
    let dir = TempDir::new("crash");
    let paths = test_paths(dir.path());

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).unwrap();
        vault
            .set_provider_credential("profile-1", b"old-secret")
            .unwrap();
    }

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).unwrap();
        let client = provider_client(&vault.stronghold).unwrap();
        client
            .store()
            .insert(b"profile-1".to_vec(), b"new-secret".to_vec(), None)
            .unwrap();
    }

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).unwrap();
    assert_eq!(
        vault.get_provider_credential("profile-1").unwrap(),
        Some(b"old-secret".to_vec()),
        "crash before save must preserve the previous committed secret"
    );
}

#[test]
fn credential_record_compare_and_set_rejects_a_stale_revision() {
    let dir = TempDir::new("cas");
    let paths = test_paths(dir.path());
    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).expect("unlock succeeds");

    let (applied, revision) = vault
        .write_provider_credential_record("profile-1", Some(b"first"), None)
        .expect("write succeeds");
    assert!(applied);
    assert_eq!(revision, 1);

    let (applied, revision) = vault
        .write_provider_credential_record("profile-1", Some(b"second"), Some(1))
        .expect("write succeeds");
    assert!(applied);
    assert_eq!(revision, 2);

    let (applied, revision) = vault
        .write_provider_credential_record("profile-1", Some(b"stale"), Some(1))
        .expect("stale write returns a result");
    assert!(!applied, "a stale revision must not be applied");
    assert_eq!(revision, 2);
    assert_eq!(
        vault.get_provider_credential("profile-1").unwrap(),
        Some(b"second".to_vec())
    );

    let (applied, revision) = vault
        .write_provider_credential_record("profile-1", None, Some(2))
        .expect("delete succeeds");
    assert!(applied);
    assert_eq!(revision, 3);
    assert_eq!(vault.get_provider_credential("profile-1").unwrap(), None);
    assert_eq!(
        vault.read_provider_credential_record("profile-1").unwrap(),
        (None, 3)
    );
}

#[test]
fn concurrent_unchecked_writes_never_lose_a_revision_increment() {
    const WRITER_COUNT: usize = 16;

    let dir = TempDir::new("cas-concurrent-unchecked");
    let paths = test_paths(dir.path());
    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).expect("unlock succeeds");
    let barrier = std::sync::Arc::new(std::sync::Barrier::new(WRITER_COUNT));

    let handles: Vec<_> = (0..WRITER_COUNT)
        .map(|writer| {
            let vault = vault.clone();
            let barrier = barrier.clone();
            std::thread::spawn(move || {
                barrier.wait();
                vault
                    .write_provider_credential_record(
                        "profile-1",
                        Some(format!("writer-{writer}").as_bytes()),
                        None,
                    )
                    .expect("unchecked write succeeds")
            })
        })
        .collect();

    let outcomes: Vec<(bool, u64)> = handles
        .into_iter()
        .map(|handle| handle.join().expect("writer thread must not panic"))
        .collect();

    assert!(
        outcomes.iter().all(|(applied, _)| *applied),
        "every unchecked write must apply: {outcomes:?}"
    );

    let (_, final_revision) = vault.read_provider_credential_record("profile-1").unwrap();
    assert_eq!(
        final_revision, WRITER_COUNT as u64,
        "every concurrent increment must be preserved; a lower revision means \
         the read-increment-write sequence raced and lost an update"
    );

    let mut revisions: Vec<u64> = outcomes.into_iter().map(|(_, revision)| revision).collect();
    revisions.sort_unstable();
    let expected: Vec<u64> = (1..=WRITER_COUNT as u64).collect();
    assert_eq!(
        revisions, expected,
        "each writer must observe a distinct, consecutive revision — a \
         duplicate means two threads read the same revision and both wrote"
    );
}

#[test]
fn concurrent_compare_and_set_on_the_same_expected_revision_has_exactly_one_winner() {
    const WRITER_COUNT: usize = 16;

    let dir = TempDir::new("cas-concurrent-same-revision");
    let paths = test_paths(dir.path());
    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).expect("unlock succeeds");

    let (_, baseline_revision) = vault
        .write_provider_credential_record("profile-1", Some(b"baseline"), None)
        .expect("baseline write succeeds");

    let barrier = std::sync::Arc::new(std::sync::Barrier::new(WRITER_COUNT));
    let handles: Vec<_> = (0..WRITER_COUNT)
        .map(|writer| {
            let vault = vault.clone();
            let barrier = barrier.clone();
            std::thread::spawn(move || {
                barrier.wait();
                vault
                    .write_provider_credential_record(
                        "profile-1",
                        Some(format!("racer-{writer}").as_bytes()),
                        Some(baseline_revision),
                    )
                    .expect("compare-and-set write succeeds")
            })
        })
        .collect();

    let outcomes: Vec<(bool, u64)> = handles
        .into_iter()
        .map(|handle| handle.join().expect("writer thread must not panic"))
        .collect();

    let applied_count = outcomes.iter().filter(|(applied, _)| *applied).count();
    assert_eq!(
        applied_count, 1,
        "exactly one racer must win a compare-and-set against a shared \
         expected revision, got {applied_count} winners: {outcomes:?}"
    );

    let (_, final_revision) = vault.read_provider_credential_record("profile-1").unwrap();
    assert_eq!(
        final_revision,
        baseline_revision + 1,
        "only the single winning write may advance the revision"
    );
}

#[test]
fn credential_record_revision_survives_a_restart() {
    let dir = TempDir::new("cas-restart");
    let paths = test_paths(dir.path());

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).unwrap();
        vault
            .write_provider_credential_record("profile-1", Some(b"secret"), None)
            .unwrap();
    }

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).unwrap();
    let (value, revision) = vault.read_provider_credential_record("profile-1").unwrap();
    assert_eq!(value, Some(b"secret".to_vec()));
    assert_eq!(revision, 1);
}

#[test]
fn replacement_survives_a_restart() {
    let dir = TempDir::new("replace");
    let paths = test_paths(dir.path());

    {
        let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
            "vault-password",
        )));
        let vault = state.ensure_unlocked(&paths).unwrap();
        vault
            .set_provider_credential("profile-1", b"old-secret")
            .unwrap();
        vault
            .set_provider_credential("profile-1", b"new-secret")
            .unwrap();
    }

    let state = SecureVaultState::with_password_source(Box::new(FixedPasswordSource::new(
        "vault-password",
    )));
    let vault = state.ensure_unlocked(&paths).unwrap();
    assert_eq!(
        vault.get_provider_credential("profile-1").unwrap(),
        Some(b"new-secret".to_vec())
    );
}
