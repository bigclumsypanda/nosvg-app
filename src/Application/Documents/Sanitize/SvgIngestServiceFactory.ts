import type { SvgGatePort } from "@/Application/Ports/Interfaces/SvgGatePort";
import { SvgSubtreeRejectedError } from "@/Domain/Transactions/Engine/Models/SvgSubtreeRejectedError";

import type { SvgIngestService } from "../Interfaces/SvgIngestService";
import { SvgSanitizer } from "./SvgSanitizer";

export class SvgIngestServiceFactory
{
  static create(port: SvgGatePort): SvgIngestService
  {
    return {
      async ingestDocument(svg)
      {
        const sanitized = SvgSanitizer.sanitize(svg);

        if (sanitized.errors.length > 0) {
          return { svg: "", warnings: sanitized.warnings, errors: sanitized.errors, compat: null };
        }

        const compat = await port.compatGate(sanitized.svg);

        return { svg: sanitized.svg, warnings: sanitized.warnings, errors: [], compat };
      },

      sanitizeFragment(xml, options)
      {
        const sanitized = SvgSanitizer.sanitize(xml, { fragment: true, ...options });

        if (sanitized.errors.length > 0) {
          throw new SvgSubtreeRejectedError(`sanitization rejected the subtree: ${sanitized.errors[0]!.message}`);
        }

        return sanitized.svg;
      },

      sanitizeDocument(svg, options)
      {
        const sanitized = SvgSanitizer.sanitize(svg, { ...options });

        if (sanitized.errors.length > 0) {
          throw new SvgSubtreeRejectedError(`sanitization rejected the document: ${sanitized.errors[0]!.message}`);
        }

        return sanitized.svg;
      },
    };
  }
}
