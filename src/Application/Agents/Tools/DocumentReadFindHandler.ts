import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { DOCUMENT_READ_BUDGETS } from "../Config/DocumentReadBudgets";
import type { DocumentReadRuntime } from "../Interfaces/DocumentReadRuntime";
import { DocumentReadEncoding } from "../Models/DocumentReadEncoding";
import type { NoSvgToolHandler } from "../Types/NoSvgToolHandler";

export class DocumentReadFindHandler
{
  static create(runtime: DocumentReadRuntime): NoSvgToolHandler
  {
    const { snapshot, now, report } = runtime;

    return (input) => {
      const startedAt = now();
      const current = snapshot();
      const query = input["query"] as string;
      const limit = Math.min((input["limit"] as number | undefined) ?? DOCUMENT_READ_BUDGETS.findMaxResults, DOCUMENT_READ_BUDGETS.findMaxResults);
      const tree: SvgTree = SvgTreeParser.parse(current.artwork);
      const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: current.manifest });

      const tokens = query
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length > 0);

      const scored: { id: string; score: number; matchedOn: string }[] = [];

      for (const node of semantic.byId.values()) {
        const record = current.manifest.layers[node.id];
        const name = node.name.toLowerCase();
        const description = (record?.description ?? "").toLowerCase();
        const tags = node.tags.map((tag) => tag.toLowerCase());
        const id = node.id.toLowerCase();
        let score = 0;
        let matchedOn = "";

        for (const token of tokens) {
          if (name === token) {
            score += 3;
            matchedOn = "name";
          } else if (name.includes(token)) {
            score += 2;
            matchedOn = matchedOn === "" ? "name" : matchedOn;
          }

          if (description.includes(token)) {
            score += 2;
            matchedOn = matchedOn === "" ? "description" : matchedOn;
          }

          if (tags.some((tag) => tag === token || tag.includes(token))) {
            score += 2;
            matchedOn = matchedOn === "" ? "tags" : matchedOn;
          }

          if (id.includes(token)) {
            score += 1;
            matchedOn = matchedOn === "" ? "id" : matchedOn;
          }
        }

        if (score > 0) {
          scored.push({ id: node.id, score, matchedOn });
        }
      }

      scored.sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
      const totalMatches = scored.length;
      const kept = scored.slice(0, limit);

      const results = kept.map((entry) => {
        const node = semantic.byId.get(entry.id)!;

        return {
          id: node.id,
          name: node.name,
          parentId: node.parentId,
          visible: node.visible,
          locked: node.locked,
          matchedOn: entry.matchedOn,
          score: entry.score,
        };
      });

      let visibleResults = results;

      const assemble = (entries: typeof results, truncated: boolean, narrowing: string | null): Record<string, unknown> => ({
        revision: current.revision,
        query,
        results: entries,
        resultCount: entries.length,
        totalMatches,
        ...(truncated ? { truncated: true as const, narrowing: narrowing! } : {}),
        diagnostics: { durationMs: Math.max(0, now() - startedAt), revision: current.revision },
      });

      let data = assemble(
        visibleResults,
        totalMatches > visibleResults.length,
        totalMatches > visibleResults.length ? "many layers matched; re-run with a more specific query or a smaller limit" : null,
      );

      while (DocumentReadEncoding.utf8ByteLength(JSON.stringify(data)) > DOCUMENT_READ_BUDGETS.findMaxChars) {
        if (visibleResults.length <= 1) {
          break;
        }

        visibleResults = visibleResults.slice(0, Math.max(1, Math.floor(visibleResults.length / 2)));
        data = assemble(visibleResults, true, "results exceed the character budget; re-run with a more specific query");
      }

      const sizeBytes = DocumentReadEncoding.utf8ByteLength(JSON.stringify(data));
      report("find_layers", startedAt, sizeBytes, current.revision);

      return Promise.resolve({
        ok: true as const,
        summary: `${visibleResults.length} of ${totalMatches} layer matches at revision ${current.revision}`,
        revision: current.revision,
        data,
      });
    };
  }
}
