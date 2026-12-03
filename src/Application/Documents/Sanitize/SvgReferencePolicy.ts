export class SvgReferencePolicy
{
  static localReferenceId(value: string): string | null
  {
    const trimmed = value.trim();
    const urlMatch = trimmed.match(/^url\(\s*#([A-Za-z0-9._:-]+)\s*\)$/);

    if (urlMatch !== null) {
      return urlMatch[1]!;
    }

    const hrefMatch = trimmed.match(/^#([A-Za-z0-9._:-]+)$/);

    return hrefMatch?.[1] ?? null;
  }

  static isSafeHref(value: string, elementName: string): boolean
  {
    const trimmed = value.trim();

    if (trimmed.startsWith("#") && /^#[A-Za-z0-9._:-]+$/.test(trimmed)) {
      return true;
    }

    if (SvgReferencePolicy.isLocalUrlRef(trimmed)) {
      return true;
    }

    if (elementName === "image") {
      const withoutWhitespace = trimmed.replace(/\s+/g, "");

      return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(withoutWhitespace);
    }

    return false;
  }

  static looksLikeEmbeddedRaster(value: string): boolean
  {
    return /^\s*data:image\/(png|jpeg|webp);base64,/i.test(value);
  }

  static normalizeHrefValue(value: string): string
  {
    const trimmed = value.trim();

    return /^data:/i.test(trimmed) ? trimmed.replace(/\s+/g, "") : trimmed;
  }

  static isLocalUrlRef(value: string): boolean
  {
    return /^url\(\s*#[A-Za-z0-9._:-]+\s*\)$/.test(value);
  }

  static isLocalPaintFallback(value: string): boolean
  {
    const match = value.match(/^(.*)\surl\(\s*(#[A-Za-z0-9._:-]+)\s*\)$/);

    if (match === null) {
      return false;
    }

    const color = match[1]!.trim();

    return (
      color.length > 0
      && color.length <= 128
      && !/[()@;{}!]/.test(color)
      && !/url\s*\(/i.test(color)
      && !/javascript\s*:/i.test(color)
    );
  }

  static hasNonLocalUrl(value: string): boolean
  {
    const pattern = /url\s*\(\s*([^)]*?)\s*\)/gi;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(value)) !== null) {
      if (!SvgReferencePolicy.isLocalUrlTarget(match[1]!)) {
        return true;
      }
    }

    return false;
  }

  private static isLocalUrlTarget(rawTarget: string): boolean
  {
    let target = rawTarget.trim();

    if (
      target.length >= 2
      && ((target.startsWith('"') && target.endsWith('"'))
        || (target.startsWith("'") && target.endsWith("'")))
    ) {
      target = target.slice(1, -1).trim();
    }

    return /^#[A-Za-z0-9._:-]+$/.test(target);
  }
}
