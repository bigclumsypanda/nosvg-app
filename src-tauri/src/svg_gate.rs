use serde::Serialize;

pub const MAX_COMPAT_GATE_BYTES: usize = 16 * 1024 * 1024;

pub fn check_gate_input_size(svg: &str) -> Result<(), String> {
    if svg.len() > MAX_COMPAT_GATE_BYTES {
        return Err(format!(
            "svg input exceeds the {MAX_COMPAT_GATE_BYTES} byte gate limit"
        ));
    }
    Ok(())
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum CompatGateResult {
    Ok,
    Degraded { warnings: Vec<String> },
}

pub fn run_compat_gate(svg: &str) -> CompatGateResult {
    let options = usvg::Options::default();
    match usvg::Tree::from_str(svg, &options) {
        Ok(_) => CompatGateResult::Ok,
        Err(error) => CompatGateResult::Degraded {
            warnings: vec![format!(
                "the canonical renderer could not fully parse the artwork: {error}"
            )],
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_sanitized_svg_parses_cleanly() {
        let svg = r##"<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
  <rect width="100" height="100" fill="url(#g)"/>
  <path d="M0 0L10 10" stroke="#000"/>
  <text x="5" y="5" font-size="12">Hello</text>
</svg>"##;
        assert_eq!(run_compat_gate(svg), CompatGateResult::Ok);
    }

    #[test]
    fn non_svg_root_reports_degraded() {
        match run_compat_gate("<foo/>") {
            CompatGateResult::Degraded { warnings } => {
                assert!(!warnings.is_empty());
            }
            other => panic!("expected degraded, got {other:?}"),
        }
    }

    #[test]
    fn oversized_gate_input_is_rejected_before_parsing() {
        let huge = "x".repeat(MAX_COMPAT_GATE_BYTES + 1);
        assert!(check_gate_input_size(&huge).is_err());
        assert!(check_gate_input_size("<svg/>").is_ok());
    }

    #[test]
    fn active_content_is_not_a_gate_matter() {
        let svg = r#"<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="1" height="1"/></svg>"#;
        assert_eq!(run_compat_gate(svg), CompatGateResult::Ok);
    }
}
