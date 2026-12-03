use super::*;
use std::path::PathBuf;

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-atomic-{tag}-{}-{}",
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

#[test]
fn writes_content_and_leaves_no_temp_file_behind() {
    let dir = TempDir::new("write");
    let target = dir.path().join("doc.nosvg");

    atomic_write(&target, b"<svg/>").expect("atomic write succeeds");
    assert_eq!(std::fs::read_to_string(&target).unwrap(), "<svg/>");

    let leftovers: Vec<_> = std::fs::read_dir(dir.path())
        .unwrap()
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name != "doc.nosvg")
        .collect();
    assert!(
        leftovers.is_empty(),
        "no temp files may remain: {leftovers:?}"
    );
}

#[test]
fn overwrites_existing_content() {
    let dir = TempDir::new("overwrite");
    let target = dir.path().join("doc.nosvg");
    std::fs::write(&target, "old").unwrap();

    atomic_write(&target, b"new").expect("atomic overwrite succeeds");
    assert_eq!(std::fs::read_to_string(&target).unwrap(), "new");
}

#[cfg(unix)]
#[test]
fn exclusive_temp_creation_rejects_a_preexisting_symlink() {
    use std::ffi::OsStr;
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("temp-symlink");
    let outside = TempDir::new("temp-symlink-outside");
    let secret = outside.path().join("secret.txt");
    std::fs::write(&secret, "must remain unchanged").unwrap();
    let temp_name = OsStr::new(".nosvg-test-temp.tmp");
    symlink(&secret, dir.path().join(temp_name)).expect("symlink must be creatable");

    let parent = unix::open_directory(dir.path(), false).expect("parent must open");
    let result = unix::create_temp_file(&parent, temp_name);

    assert!(
        result.is_err(),
        "create_new/no-follow must reject the symlink"
    );
    assert_eq!(
        std::fs::read_to_string(&secret).unwrap(),
        "must remain unchanged"
    );
}

#[cfg(unix)]
#[test]
fn atomic_write_replaces_a_target_symlink_without_following_it() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("target-symlink");
    let outside = TempDir::new("target-symlink-outside");
    let secret = outside.path().join("secret.txt");
    std::fs::write(&secret, "must remain unchanged").unwrap();
    let target = dir.path().join("document.nosvg");
    symlink(&secret, &target).expect("symlink must be creatable");

    atomic_write(&target, b"new content").expect("atomic write succeeds");

    assert_eq!(
        std::fs::read_to_string(&secret).unwrap(),
        "must remain unchanged"
    );
    assert_eq!(std::fs::read_to_string(&target).unwrap(), "new content");
}

#[cfg(unix)]
#[test]
fn secure_read_rejects_a_final_symlink() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("read-symlink");
    let outside = TempDir::new("read-symlink-outside");
    let secret = outside.path().join("secret.txt");
    std::fs::write(&secret, "secret").unwrap();
    let link = dir.path().join("link.txt");
    symlink(&secret, &link).expect("symlink must be creatable");

    assert!(read_text_file(&link, None).is_err());
}

#[cfg(unix)]
#[test]
fn atomic_write_rejects_a_symlinked_parent_without_writing_outside() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("parent-symlink");
    let outside = TempDir::new("parent-symlink-outside");
    symlink(outside.path(), dir.path().join("exports")).expect("symlink must be creatable");
    let target = dir.path().join("exports").join("new.nosvg");

    assert!(atomic_write(&target, b"must not escape").is_err());
    assert!(!outside.path().join("new.nosvg").exists());
}

#[cfg(unix)]
#[test]
fn secure_read_directory_refuses_symlinked_ancestors() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("read-dir-symlink");
    let outside = TempDir::new("read-dir-symlink-outside");
    std::fs::create_dir_all(outside.path().join("nested")).unwrap();
    std::fs::write(outside.path().join("nested/file.txt"), "secret").unwrap();
    symlink(outside.path(), dir.path().join("linked")).expect("symlink must be creatable");

    assert!(read_directory(&dir.path().join("linked").join("nested")).is_err());
}

#[cfg(unix)]
#[test]
fn secure_remove_and_rename_reject_symlinked_parents() {
    use std::os::unix::fs::symlink;

    let dir = TempDir::new("remove-rename-symlink");
    let outside = TempDir::new("remove-rename-symlink-outside");
    std::fs::write(outside.path().join("secret.txt"), "keep").unwrap();
    symlink(outside.path(), dir.path().join("linked")).expect("symlink must be creatable");

    assert!(remove_file(&dir.path().join("linked").join("secret.txt")).is_err());
    assert!(rename(
        &dir.path().join("linked").join("secret.txt"),
        &dir.path().join("linked").join("renamed.txt")
    )
    .is_err());
    assert_eq!(
        std::fs::read_to_string(outside.path().join("secret.txt")).unwrap(),
        "keep"
    );
}

#[cfg(windows)]
#[test]
fn ensure_directory_does_not_require_write_access_on_ancestors() {
    use std::process::Command;

    let root = TempDir::new("ensure-dir-ancestor");
    let ancestor = root.path().join("ancestor");
    let target = ancestor.join("target");
    std::fs::create_dir_all(&target).expect("target dir must be creatable");

    let deny = Command::new("icacls")
        .arg(&ancestor)
        .arg("/deny")
        .arg("*S-1-1-0:(WD,AD,WEA,WA)")
        .output()
        .expect("icacls must run");
    assert!(deny.status.success(), "icacls deny failed: {deny:?}");

    let result = ensure_directory(&target);

    let _ = Command::new("icacls")
        .arg(&ancestor)
        .arg("/remove:d")
        .arg("*S-1-1-0")
        .output();

    result.expect("the target directory must be ensured without writing to ancestors");
}
