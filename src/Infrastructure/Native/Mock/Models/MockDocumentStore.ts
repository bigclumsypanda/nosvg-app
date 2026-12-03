import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { CompatibilityWarning } from "@/Domain/Document/Interfaces/CompatibilityWarning";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterValidationError } from "@/Domain/Parameters/Models/ParameterValidationError";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { StoredDocument } from "../Interfaces/StoredDocument";
import type { MockManifestOverrides } from "../Types/MockManifestOverrides";

export class MockDocumentStore
{
  static createManifest(overrides?: MockManifestOverrides): NoSvgManifest
  {
    const base: NoSvgManifest = {
      format: { id: "nosvg/document", version: 1 },
      document: {
        uuid: "123e4567-e89b-12d3-a456-426614174000",
        name: "Mock document",
        createdAt: "2026-09-04T00:00:00Z",
        updatedAt: "2026-09-04T00:00:00Z",
      },
      canvas: {
        viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
        width: 100,
        height: 100,
        preserveAspectRatio: "xMidYMid meet",
        units: "px",
      },
      layers: {},
    };

    return {
      ...base,
      ...overrides,
      format: { ...base.format, ...overrides?.format },
      document: { ...base.document, ...overrides?.document },
      canvas: { ...base.canvas, ...overrides?.canvas },
    };
  }

  static encode(state: StoredDocument): string
  {
    return JSON.stringify({
      manifest: state.manifest,
      artwork: state.artwork,
      preview: state.preview === null ? undefined : Array.from(state.preview),
      references: Object.fromEntries(Object.entries(state.references).map(([key, bytes]) => [key, Array.from(bytes)])),
    });
  }

  static encodeMock(state: {
    manifest: NoSvgManifest;
    artwork: string;
    preview?: Uint8Array | null;
    references?: Readonly<Record<string, Uint8Array>>;
  }): string
  {
    return MockDocumentStore.encode({
      manifest: state.manifest,
      artwork: state.artwork,
      preview: state.preview ?? null,
      references: { ...(state.references ?? {}) },
    });
  }

  static decode(content: string): StoredDocument
  {
    let value: unknown;

    try {
      value = JSON.parse(content);
    } catch {
      throw new DocumentStoreError("invalid_archive", "Mock native: stored document is not valid container JSON.");
    }

    if (!MockDocumentStore.isRecord(value) || !MockDocumentStore.isRecord(value["manifest"]) || typeof value["artwork"] !== "string") {
      throw new DocumentStoreError("invalid_archive", "Mock native: stored document lacks manifest.json or artwork.svg.");
    }

    return {
      manifest: value["manifest"] as unknown as NoSvgManifest,
      artwork: value["artwork"],
      preview: MockDocumentStore.toBytes(value["preview"]),
      references: MockDocumentStore.toBytesMap(value["references"]),
    };
  }

  static byteLength(content: string): number
  {
    return new TextEncoder().encode(content).byteLength;
  }

  static fingerprint(path: string, content: string): DocumentFingerprint
  {
    return {
      path,
      modifiedAt: "2026-09-04T00:00:00Z",
      sizeBytes: MockDocumentStore.byteLength(content),
      sha256: `mocksha256:${MockDocumentStore.fnv1aHex(content)}`,
    };
  }

  static validateSaveManifest(value: NoSvgManifest, artworkXml: string): NoSvgManifest
  {
    const format = MockDocumentStore.isRecord(value.format) ? value.format : undefined;

    if (format?.["id"] !== "nosvg/document" || format?.["version"] !== 1) {
      throw new DocumentStoreError("schema_error", "Mock native: only current-format (v1) documents can be saved.");
    }

    const hasParameters = Object.values(value.layers).some((layer) => (layer.params ?? []).length > 0);

    if (!hasParameters) {
      return value;
    }

    try {
      const artwork = SvgTreeParser.parse(artworkXml);
      ParameterBindingValidator.validateDocumentBindings(value, artwork);
    } catch (error) {
      if (error instanceof ParameterValidationError) {
        throw new DocumentStoreError("schema_error", "Mock native: parameter schema is invalid.", {
          issues: error.issues,
        });
      }

      throw new DocumentStoreError("schema_error", "Mock native: artwork or parameter bindings are invalid.");
    }

    return value;
  }

  static open(stored: StoredDocument, path: string): Omit<OpenedNoSvgDocument, "fingerprint">
  {
    const format = MockDocumentStore.isRecord(stored.manifest.format) ? stored.manifest.format : undefined;
    const version = typeof format?.["version"] === "number" ? format["version"] : undefined;

    if (format?.["id"] !== "nosvg/document" || version === undefined) {
      throw new DocumentStoreError("invalid_archive", "Mock native: missing or wrong format envelope.");
    }

    if (version > 1) {
      return {
        path,
        mode: "read_only",
        document: {
          version,
          manifest: null,
          artwork: stored.artwork,
          preview: stored.preview,
          references: stored.references,
          warnings: [
            {
              code: "format.future_read_only",
              message: `format version ${version} is newer than supported; opened read-only`,
            },
          ],
        },
      };
    }

    let manifest = stored.manifest;
    const warnings: CompatibilityWarning[] = [];

    if (version === 0) {
      const document: Record<string, unknown> = MockDocumentStore.isRecord(manifest.document) ? { ...manifest.document } : {};

      if (typeof document["updatedAt"] !== "string") {
        document["updatedAt"] = typeof document["createdAt"] === "string" ? document["createdAt"] : new Date(0).toISOString();
      }

      manifest = {
        ...manifest,
        format: { ...manifest.format, version: 1 },
        document: document as unknown as NoSvgManifest["document"],
      };

      warnings.push({
        code: "format.migrated",
        message: "format version 0 migrated to 1 in memory",
      });
    } else if (version !== 1) {
      throw new DocumentStoreError("schema_error", "Mock native: unsupported format version.");
    }

    manifest = MockDocumentStore.validateSaveManifest(manifest, stored.artwork);

    const layers = MockDocumentStore.isRecord(manifest.layers) ? manifest.layers : {};
    const dangling = Object.keys(layers).filter((id) => !stored.artwork.includes(`data-nosvg-id="${id}"`));

    if (dangling.length > 0) {
      throw new DocumentStoreError("schema_error", "Mock native: dangling managed layer records.", {
        issues: dangling.map((id) => ({
          location: `layers['${id}']`,
          message: `managed layer id '${id}' is not present in artwork.svg`,
        })),
      });
    }

    return {
      path,
      mode: "read_write",
      document: {
        version: 1,
        manifest,
        artwork: stored.artwork,
        preview: stored.preview,
        references: stored.references,
        warnings,
      },
    };
  }

  static rejectWith(error: unknown): Promise<never>
  {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  }

  private static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null;
  }

  private static toBytes(value: unknown): Uint8Array | null
  {
    if (value === null || value === undefined) {
      return null;
    }

    if (value instanceof Uint8Array) {
      return value;
    }

    if (Array.isArray(value)) {
      return Uint8Array.from(value as readonly number[]);
    }

    return null;
  }

  private static toBytesMap(value: unknown): Record<string, Uint8Array>
  {
    if (!MockDocumentStore.isRecord(value)) {
      return {};
    }

    const result: Record<string, Uint8Array> = {};

    for (const [key, bytes] of Object.entries(value)) {
      result[key] = MockDocumentStore.toBytes(bytes) ?? new Uint8Array();
    }

    return result;
  }

  private static fnv1aHex(value: string): string
  {
    let hash = 0x811c9dc5;

    for (let index = 0; index < value.length; index++) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return hash.toString(16).padStart(8, "0");
  }
}
