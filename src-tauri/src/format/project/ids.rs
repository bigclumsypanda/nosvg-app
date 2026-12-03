// Lowercase-only keeps entry names collision-free on case-insensitive file systems.
pub fn is_entry_id(id: &str) -> bool {
    if id.is_empty() || id.len() > 64 {
        return false;
    }
    let mut chars = id.chars();
    match chars.next() {
        Some(first) if first.is_ascii_alphanumeric() && !first.is_ascii_uppercase() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '_' || c == '-')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_uuid_style_ids() {
        assert!(is_entry_id("550e8400-e29b-41d4-a716-446655440000"));
    }

    #[test]
    fn rejects_traversal_and_uppercase() {
        assert!(!is_entry_id("../escape"));
        assert!(!is_entry_id("Frame-1"));
        assert!(!is_entry_id(""));
    }
}
