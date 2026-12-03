import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { CyrillicTransliterator } from "@/Shared/Language/Models/CyrillicTransliterator";

export class SvgManagedIdAllocator
{
  static allocateManagedId(base: string, reserved: ReadonlySet<string>): string
  {
    const normalized = SvgManagedIdAllocator.slugify(base) || "layer";

    for (let suffix = 1;; suffix += 1) {
      const suffixText = suffix === 1 ? "" : `-${suffix}`;
      const availableLength = 64 - suffixText.length;
      const candidate = `${normalized.slice(0, availableLength)}${suffixText}`;

      if (!reserved.has(candidate)) {
        return candidate;
      }
    }
  }

  static collectAttributeValues(root: SvgElement, attribute: string, values: Set<string>): void
  {
    const value = SvgNavigation.getAttribute(root, attribute);

    if (value !== undefined) {
      values.add(value);
    }

    for (const child of root.children) {
      if (child.kind === "element") {
        SvgManagedIdAllocator.collectAttributeValues(child, attribute, values);
      }
    }
  }

  static slugify(value: string): string
  {
    const slug = CyrillicTransliterator.transliterate(value)
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/[-_.]{2,}/g, "-")
      .replace(/^[-_.]+|[-_.]+$/g, "")
      .toLowerCase();

    if (slug.length === 0) {
      return "layer";
    }

    return /^[A-Za-z0-9]/.test(slug) ? slug : `layer-${slug}`;
  }
}
