import { LOCAL_FRAGMENT_PATTERN, REFERENCE_BEARING_ATTRIBUTES, URL_REFERENCE_PATTERN } from "../Config/AllowedAttributes";

// `set_property` bypasses the fragment sanitizer, so this enforces local `#id`-only `url(...)`; external targets are forbidden.
export class AttributeReferencePolicy
{
  static allows(attribute: string, value: string): boolean
  {
    const targets = AttributeReferencePolicy.urlTargets(value);

    if (targets.length === 0) {
      return true;
    }

    if (!REFERENCE_BEARING_ATTRIBUTES.has(attribute)) {
      return false;
    }

    return targets.every((target) => LOCAL_FRAGMENT_PATTERN.test(AttributeReferencePolicy.unquote(target)));
  }

  private static urlTargets(value: string): readonly string[]
  {
    // Fresh matcher per call: the shared pattern is global, so reusing it would carry `lastIndex` between values.
    const pattern = new RegExp(URL_REFERENCE_PATTERN.source, URL_REFERENCE_PATTERN.flags);
    const targets: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(value)) !== null) {
      targets.push(match[1] ?? "");
    }

    return targets;
  }

  private static unquote(rawTarget: string): string
  {
    const target = rawTarget.trim();
    const quoted = target.length >= 2 && ((target.startsWith('"') && target.endsWith('"')) || (target.startsWith("'") && target.endsWith("'")));

    return quoted ? target.slice(1, -1).trim() : target;
  }
}
