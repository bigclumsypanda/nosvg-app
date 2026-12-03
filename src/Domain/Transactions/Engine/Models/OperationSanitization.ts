import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { SvgSubtreeRejectedError } from "./SvgSubtreeRejectedError";

export class OperationSanitization
{
  static sanitize(operations: readonly DocumentOperation[], sanitizeSubtree: (xml: string) => string, sanitizeDocument: (svg: string) => string): DocumentOperation[]
  {
    return operations.map((operation) => {
      if (operation.type === "add_subtree" || operation.type === "replace_subtree") {
        const sanitized = sanitizeSubtree(operation.subtreeXml);

        if (sanitized.trim().length === 0) {
          throw new SvgSubtreeRejectedError(`sanitized subtree for ${operation.type} is empty (all content was removed)`);
        }

        return { ...operation, subtreeXml: sanitized };
      }

      if (operation.type === "system_replace") {
        const sanitized = sanitizeDocument(operation.artwork);

        if (sanitized.trim().length === 0) {
          throw new SvgSubtreeRejectedError("sanitized replacement document is empty (all content was removed)");
        }

        return { ...operation, artwork: sanitized };
      }

      return operation;
    });
  }
}
