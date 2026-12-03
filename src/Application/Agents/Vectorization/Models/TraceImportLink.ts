import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";
import type { VectorizeSource } from "@/Application/Ports/Types/VectorizeSource";
import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { DocumentReadEncoding } from "../../Models/DocumentReadEncoding";
import type { TraceImportLinkRecord } from "../Interfaces/TraceImportLinkRecord";
import type { TraceSession } from "../Interfaces/TraceSession";

// Kept in manifest flags, a field every released format holds; trace handles live only in memory.
export class TraceImportLink
{
  static readonly flag = "traceImport";

  static readonly profile = "lineart";

  private static readonly regionId = /^t\d+-(r\d+)(?:-\d+)?$/u;

  static async sourceKey(source: VectorizeSource): Promise<string>
  {
    if ("sha256" in source) {
      return source.sha256.toLowerCase();
    }

    const bytes = DocumentReadEncoding.decodeBase64(source.dataBase64);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));

    return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  static flags(link: Omit<TraceImportLinkRecord, "layerId">): Record<string, string>
  {
    const { a, b, c, d, e, f } = link.sourceToFrame;

    return { [TraceImportLink.flag]: JSON.stringify({ source: link.source, profile: link.profile, size: [link.width, link.height], sourceToFrame: [a, b, c, d, e, f] }) };
  }

  static imports(layers: Readonly<Record<string, LayerMetadata>>, session: Pick<TraceSession, "trace">, source: string): TraceImportLinkRecord[]
  {
    return Object.entries(layers).flatMap(([layerId, layer]) => {
      const link = TraceImportLink.parse(layerId, layer.flags?.[TraceImportLink.flag]);

      return link !== null && link.source === source && link.width === session.trace.width && link.height === session.trace.height ? [link] : [];
    });
  }

  static pick(links: readonly TraceImportLinkRecord[], artwork: SvgTree, layerIds: readonly string[]): TraceImportLinkRecord | undefined
  {
    const paths = layerIds.map((id) => SvgNavigation.resolveTarget(artwork, id)?.path).filter((path) => path !== undefined);

    const holding = links.find((link) => {
      const own = SvgNavigation.resolveTarget(artwork, link.layerId)?.path;

      return own !== undefined && paths.some((path) => own.every((step, index) => path[index] === step));
    });

    return holding ?? links.at(-1);
  }

  static regionLayers(artwork: SvgTree, link: TraceImportLinkRecord, trace: VectorizeTrace): Record<string, string>
  {
    const root = SvgNavigation.resolveTarget(artwork, link.layerId)?.node;
    const known = new Set(trace.regions.map((region) => region.id));
    const regionLayers: Record<string, string> = {};

    if (root === undefined || link.profile !== TraceImportLink.profile) {
      return regionLayers;
    }

    const visit = (element: SvgElement, layerId: string): void => {
      const own = SvgNavigation.getAttribute(element, DATA_NOSVG_ID) ?? layerId;
      const region = TraceImportLink.regionId.exec(SvgNavigation.getAttribute(element, "id") ?? "")?.[1];

      if (region !== undefined && known.has(region)) {
        regionLayers[region] ??= own;
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          visit(child, own);
        }
      }
    };

    visit(root, link.layerId);

    return regionLayers;
  }

  private static parse(layerId: string, value: string | undefined): TraceImportLinkRecord | null
  {
    if (value === undefined) {
      return null;
    }

    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      const { source, profile, size, sourceToFrame } = parsed;

      const numbers = (entry: unknown, length: number): entry is number[] =>
        Array.isArray(entry) && entry.length === length && entry.every((item) => typeof item === "number" && Number.isFinite(item));

      if (typeof source !== "string" || typeof profile !== "string" || !numbers(size, 2) || !numbers(sourceToFrame, 6)) {
        return null;
      }

      const [a, b, c, d, e, f] = sourceToFrame as [number, number, number, number, number, number];
      const matrix: Matrix2D = { a, b, c, d, e, f };

      return { layerId, source, profile, width: size[0] ?? 0, height: size[1] ?? 0, sourceToFrame: matrix };
    } catch {
      return null;
    }
  }
}
