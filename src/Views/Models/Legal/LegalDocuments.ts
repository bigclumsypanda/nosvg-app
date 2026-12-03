import licenseText from "../../../../LICENSE.txt?raw";

export const NOSVG_LICENSE_TEXT: string = licenseText;

export const LEGAL_COPYRIGHT_HOLDER = "Andrii Plaksin";

export const LEGAL_COPYRIGHT_YEAR = 2026;

export type LegalDocumentKind = "license" | "notices";

export async function loadLegalDocumentText(kind: LegalDocumentKind): Promise<string>
{
  if (kind === "license") {
    return NOSVG_LICENSE_TEXT;
  }

  const notices = await import("../../../../THIRD_PARTY_NOTICES.txt?raw");

  return notices.default;
}
