use roxmltree::Document;

use crate::format::error::OpenError;
use crate::format::MAX_XML_DEPTH;

pub fn canonical_xml(doc: &Document) -> Result<String, OpenError> {
    let mut out = String::with_capacity(doc.root_element().range().len());
    out.push_str("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
    write_element(&doc.root_element(), 0, false, &mut out)?;
    Ok(out)
}

fn indent(depth: usize, out: &mut String) {
    for _ in 0..depth {
        out.push_str("  ");
    }
}

fn is_text_context(node: &roxmltree::Node<'_, '_>) -> bool {
    matches!(
        node.tag_name().name(),
        "text" | "tspan" | "tref" | "textPath" | "altGlyph" | "title" | "desc"
    )
}

fn is_whitespace_text(text: &str) -> bool {
    text.trim().is_empty()
}

fn write_element(
    node: &roxmltree::Node<'_, '_>,
    depth: usize,
    inline: bool,
    out: &mut String,
) -> Result<(), OpenError> {
    if depth > MAX_XML_DEPTH {
        return Err(OpenError::svg_error(format!(
            "artwork.svg nesting depth exceeds the {MAX_XML_DEPTH} level limit"
        )));
    }
    if !inline {
        indent(depth, out);
    }
    out.push('<');
    out.push_str(&element_qname(node));

    let mut declarations = local_namespaces(node);
    declarations.sort_by(|a, b| {
        (a.0.as_deref().unwrap_or(""), a.1.as_str())
            .cmp(&(b.0.as_deref().unwrap_or(""), b.1.as_str()))
    });
    for (prefix, uri) in declarations {
        match prefix {
            None => {
                out.push_str(" xmlns=\"");
                escape_attr(&uri, out);
                out.push('"');
            }
            Some(prefix) => {
                out.push_str(" xmlns:");
                out.push_str(&prefix);
                out.push_str("=\"");
                escape_attr(&uri, out);
                out.push('"');
            }
        }
    }

    let mut attributes: Vec<roxmltree::Attribute<'_, '_>> = node.attributes().collect();
    attributes.sort_by(|a, b| {
        (a.namespace().unwrap_or(""), a.name()).cmp(&(b.namespace().unwrap_or(""), b.name()))
    });
    for attribute in attributes {
        out.push(' ');
        match attribute.namespace() {
            None => out.push_str(attribute.name()),
            Some(namespace) => {
                match node.lookup_prefix(namespace) {
                    Some(prefix) if !prefix.is_empty() => {
                        out.push_str(prefix);
                        out.push(':');
                    }
                    _ => {}
                }
                out.push_str(attribute.name());
            }
        }
        out.push_str("=\"");
        escape_attr(attribute.value(), out);
        out.push('"');
    }

    let children: Vec<roxmltree::Node<'_, '_>> = node.children().collect();
    if children.is_empty() {
        out.push_str("/>");
    } else if has_significant_text(node, &children) {
        out.push('>');
        for child in &children {
            write_child_inline(child, depth + 1, out)?;
        }
        out.push_str("</");
        out.push_str(&element_qname(node));
        out.push('>');
    } else {
        out.push('>');
        out.push('\n');
        for child in &children {
            if child.is_element() {
                write_element(child, depth + 1, false, out)?;
            } else if child.is_comment() {
                indent(depth + 1, out);
                out.push_str("<!--");
                out.push_str(&escape_comment(child.text().unwrap_or("")));
                out.push_str("-->");
                out.push('\n');
            } else if child.is_text() {
                debug_assert!(is_whitespace_text(child.text().unwrap_or("")));
            }
        }
        indent(depth, out);
        out.push_str("</");
        out.push_str(&element_qname(node));
        out.push('>');
    }
    if !inline {
        out.push('\n');
    }
    Ok(())
}

fn has_significant_text(
    node: &roxmltree::Node<'_, '_>,
    children: &[roxmltree::Node<'_, '_>],
) -> bool {
    let text_context = is_text_context(node);
    children.iter().any(|child| {
        if !child.is_text() {
            return false;
        }
        let text = child.text().unwrap_or("");
        if text_context {
            !text.is_empty()
        } else {
            !is_whitespace_text(text)
        }
    })
}

fn write_child_inline(
    node: &roxmltree::Node<'_, '_>,
    depth: usize,
    out: &mut String,
) -> Result<(), OpenError> {
    if node.is_text() {
        escape_text(node.text().unwrap_or(""), out);
    } else if node.is_element() {
        write_element(node, depth, true, out)?;
    } else if node.is_comment() {
        out.push_str("<!--");
        out.push_str(&escape_comment(node.text().unwrap_or("")));
        out.push_str("-->");
    }
    Ok(())
}

fn element_qname(node: &roxmltree::Node<'_, '_>) -> String {
    let tag = node.tag_name();
    match tag.namespace() {
        None => tag.name().to_string(),
        Some(namespace) => match node.lookup_prefix(namespace) {
            Some(prefix) if !prefix.is_empty() => format!("{prefix}:{}", tag.name()),
            _ => tag.name().to_string(),
        },
    }
}

fn local_namespaces<'a, 'input>(
    node: &roxmltree::Node<'a, 'input>,
) -> Vec<(Option<String>, String)> {
    let in_scope: Vec<(Option<String>, String)> = node
        .namespaces()
        .map(|ns| (ns.name().map(str::to_string), ns.uri().to_string()))
        .collect();
    let parent_scope: Vec<(Option<String>, String)> = node
        .parent_element()
        .map(|parent| {
            parent
                .namespaces()
                .map(|ns| (ns.name().map(str::to_string), ns.uri().to_string()))
                .collect()
        })
        .unwrap_or_default();

    let mut local: Vec<(Option<String>, String)> = in_scope
        .iter()
        .filter(|candidate| !parent_scope.contains(candidate))
        .cloned()
        .collect();

    let parent_has_default = parent_scope.iter().any(|(prefix, _)| prefix.is_none());
    let node_has_default = in_scope.iter().any(|(prefix, _)| prefix.is_none());
    if parent_has_default && !node_has_default {
        local.push((None, String::new()));
    }

    local
}

fn escape_text(value: &str, out: &mut String) {
    for c in value.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            _ => out.push(c),
        }
    }
}

fn escape_attr(value: &str, out: &mut String) {
    for c in value.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '"' => out.push_str("&quot;"),
            _ => out.push(c),
        }
    }
}

fn escape_comment(value: &str) -> String {
    value.replace("--", "- -")
}
