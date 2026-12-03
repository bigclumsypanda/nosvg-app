// mtime alone misses coarse-timestamp and same-size rewrites; the content SHA-256 is the authoritative comparison key.

use std::fs;
use std::io;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::format::document::sha256_hex;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileFingerprint {
    pub path: String,
    pub modified_at: String,
    pub size_bytes: u64,
    pub sha256: String,
}

impl FileFingerprint {
    pub fn matches(&self, other: &FileFingerprint) -> bool {
        self.path == other.path && self.sha256 == other.sha256
    }
}

pub fn fingerprint_file(path: &Path) -> io::Result<FileFingerprint> {
    fingerprint_file_within(path, crate::format::MAX_ARCHIVE_BYTES)
}

pub fn fingerprint_file_within(path: &Path, max_bytes: usize) -> io::Result<FileFingerprint> {
    let (bytes, size) = crate::filesystem::read_binary_file(path, Some(max_bytes as u64))?;
    let modified = fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .unwrap_or(UNIX_EPOCH);
    Ok(fingerprint_from_parts(path, &bytes, size, modified))
}

pub fn fingerprint_from_bytes(
    path: &Path,
    bytes: &[u8],
    size: u64,
    modified: SystemTime,
) -> FileFingerprint {
    fingerprint_from_parts(path, bytes, size, modified)
}

fn fingerprint_from_parts(
    path: &Path,
    bytes: &[u8],
    size: u64,
    modified: SystemTime,
) -> FileFingerprint {
    FileFingerprint {
        path: path.to_string_lossy().into_owned(),
        modified_at: format_rfc3339_unix(unix_seconds(modified)),
        size_bytes: size,
        sha256: sha256_hex(bytes),
    }
}

fn unix_seconds(time: SystemTime) -> i64 {
    match time.duration_since(UNIX_EPOCH) {
        Ok(duration) => duration.as_secs() as i64,
        Err(_) => 0,
    }
}

pub fn format_rfc3339_unix(seconds: i64) -> String {
    let (year, month, day) = civil_from_days(seconds.div_euclid(86_400));
    let time_of_day = seconds.rem_euclid(86_400);
    let hour = time_of_day / 3600;
    let minute = (time_of_day % 3600) / 60;
    let second = time_of_day % 60;
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z")
}

pub fn parse_rfc3339_unix(value: &str) -> Option<i64> {
    let bytes = value.as_bytes();
    let digits = |range: std::ops::Range<usize>| {
        bytes
            .get(range.clone())
            .is_some_and(|slice| slice.iter().all(|b| b.is_ascii_digit()))
    };
    if !digits(0..4)
        || bytes.get(4) != Some(&b'-')
        || !digits(5..7)
        || bytes.get(7) != Some(&b'-')
        || !digits(8..10)
        || bytes.get(10) != Some(&b'T')
        || !digits(11..13)
        || bytes.get(13) != Some(&b':')
        || !digits(14..16)
        || bytes.get(16) != Some(&b':')
        || !digits(17..19)
    {
        return None;
    }
    let number = |range: std::ops::Range<usize>| {
        bytes
            .get(range)
            .and_then(|slice| std::str::from_utf8(slice).ok())
            .and_then(|text| text.parse::<i64>().ok())
    };
    let year = number(0..4)?;
    let month = number(5..7)?;
    let day = number(8..10)?;
    let hour = number(11..13)?;
    let minute = number(14..16)?;
    let second = number(17..19)?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    if hour > 23 || minute > 59 || second > 60 {
        return None;
    }

    let mut offset = 19;
    if bytes.get(offset) == Some(&b'.') {
        offset += 1;
        let start = offset;
        while bytes.get(offset).is_some_and(|b| b.is_ascii_digit()) {
            offset += 1;
        }
        if offset == start {
            return None;
        }
    }
    let mut zone_seconds = 0_i64;
    match bytes.get(offset) {
        Some(b'Z') => {
            if offset != bytes.len() - 1 {
                return None;
            }
        }
        Some(sign @ (b'+' | b'-')) => {
            let tail = &bytes[offset + 1..];
            if tail.len() != 5
                || !tail[..2].iter().all(|b| b.is_ascii_digit())
                || tail[2] != b':'
                || !tail[3..].iter().all(|b| b.is_ascii_digit())
            {
                return None;
            }
            let zone_hour = number(offset + 1..offset + 3)?;
            let zone_minute = number(offset + 4..offset + 6)?;
            if zone_hour > 23 || zone_minute > 59 {
                return None;
            }
            zone_seconds = zone_hour * 3600 + zone_minute * 60;
            if sign == &b'-' {
                zone_seconds = -zone_seconds;
            }
        }
        _ => return None,
    }

    let days = days_from_civil(year, month, day)?;
    Some(days * 86_400 + hour * 3600 + minute * 60 + second - zone_seconds)
}

fn days_from_civil(year: i64, month: i64, day: i64) -> Option<i64> {
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let year_of_era = year - era * 400;
    let day_of_year = (153 * (if month > 2 { month - 3 } else { month + 9 }) + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    Some(era * 146_097 + day_of_era - 719_468)
}

fn civil_from_days(days_since_epoch: i64) -> (i64, i64, i64) {
    let z = days_since_epoch + 719_468;
    let era = z.div_euclid(146_097);
    let day_of_era = z - era * 146_097;
    let year_of_era =
        (day_of_era - day_of_era / 1460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let mut year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_prime = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month_prime + 2) / 5 + 1;
    let month = month_prime + if month_prime < 10 { 3 } else { -9 };
    year += if month <= 2 { 1 } else { 0 };
    (year, month, day)
}

pub fn rfc3339_now() -> String {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or(0);
    format_rfc3339_unix(now)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc3339_round_trips() {
        let cases = [
            "2026-09-04T12:34:56Z",
            "2026-09-04T00:00:00Z",
            "1970-01-01T00:00:00Z",
            "2024-02-29T23:59:59Z",
            "1999-12-31T23:59:59Z",
            "2026-09-04T12:34:56.123Z",
            "2026-09-04T14:04:56+01:30",
        ];
        for value in cases {
            let unix = parse_rfc3339_unix(value).unwrap_or_else(|| panic!("parse {value}"));
            let formatted = format_rfc3339_unix(unix);
            assert_eq!(
                parse_rfc3339_unix(&formatted),
                Some(unix),
                "normalized round trip of {value}"
            );
        }
        assert_eq!(
            parse_rfc3339_unix("2026-09-04T14:04:56+01:30"),
            parse_rfc3339_unix("2026-09-04T12:34:56Z")
        );
        assert_eq!(
            parse_rfc3339_unix("2026-09-04T12:34:56.999Z"),
            parse_rfc3339_unix("2026-09-04T12:34:56Z")
        );
    }

    #[test]
    fn rfc3339_lexicographic_order_matches_time_order() {
        let earlier = format_rfc3339_unix(1_000);
        let later = format_rfc3339_unix(2_000);
        assert!(earlier < later, "{earlier} < {later}");
    }

    #[test]
    fn fingerprints_differ_when_content_changes_and_match_on_same_state() {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-fingerprint-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("doc.nosvg");
        std::fs::write(&file, b"first content").unwrap();

        let first = fingerprint_file(&file).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(10));
        std::fs::write(&file, b"second content").unwrap();
        let second = fingerprint_file(&file).unwrap();

        assert!(first.matches(&first.clone()));
        assert!(!first.matches(&second), "content change must be detected");
        assert_ne!(first.sha256, second.sha256);
        assert_eq!(first.path, second.path);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn oversized_external_files_fail_bounded_instead_of_exhausting_memory() {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-fingerprint-huge-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("huge.nosvg");
        let bytes = vec![0_u8; crate::format::MAX_ARCHIVE_BYTES + 1];
        std::fs::write(&file, &bytes).unwrap();

        let error = fingerprint_file(&file).expect_err("oversize must fail");
        assert_eq!(error.kind(), std::io::ErrorKind::InvalidData);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn fingerprint_from_bytes_equals_fingerprint_file() {
        let dir = std::env::temp_dir().join(format!(
            "nosvg-fingerprint-bytes-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("doc.nosvg");
        let bytes = b"same bytes";
        std::fs::write(&file, bytes).unwrap();

        let from_file = fingerprint_file(&file).unwrap();
        let metadata = std::fs::metadata(&file).unwrap();
        let from_bytes =
            fingerprint_from_bytes(&file, bytes, metadata.len(), metadata.modified().unwrap());

        assert_eq!(from_file.sha256, from_bytes.sha256);
        assert!(from_file.matches(&from_bytes));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
