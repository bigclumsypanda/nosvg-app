import { describe, expect, it } from "vitest";

import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import { SecurityError } from "@/Application/Errors/SecurityError";
import { RenderError } from "@/Application/Ports/Models/RenderError";

describe("structured security errors", () => {
  it("maps structured security payloads from Rust into typed SecurityError", () => {
    const error = NativeErrorMapper.fromPayload({
      kind: "security",
      code: "path.outside_scope",
      message: "path resolved outside every allowed scope",
      operation: "document.open",
      detail: "/etc/passwd",
    });

    expect(error).toBeInstanceOf(SecurityError);
    const security = error as SecurityError;
    expect(security.code).toBe("path.outside_scope");
    expect(security.operation).toBe("document.open");
    expect(security.detail).toBe("/etc/passwd");
    expect(security.name).toBe("SecurityError");
  });

  it("maps every canonical code from native payloads", () => {
    const codes = [
      "permission.denied",
      "path.outside_scope",
      "destination.invalid",
      "native.unavailable",
      "secure.store_unavailable",
      "secure.store_corrupt",
    ] as const;

    for (const code of codes) {
      const error = NativeErrorMapper.fromPayload({ kind: "security", code, message: "x" });
      expect((error as SecurityError).code).toBe(code);
    }
  });

  it("maps non-security service payloads to a plain Error", () => {
    const error = NativeErrorMapper.fromPayload({ kind: "service", message: "io error: disk full" });
    expect(error).not.toBeInstanceOf(SecurityError);
    expect(error.message).toContain("disk full");
  });

  it("preserves structured native render failures and warning context", () => {
    const error = NativeErrorMapper.fromPayload({
      kind: "render",
      code: "unsafe_dimensions",
      message: "requested raster is too large",
      warnings: [{ code: "bounds_approximate", message: "selection bounds are approximate" }],
    });

    expect(error).toBeInstanceOf(RenderError);
    expect((error as RenderError).code).toBe("unsafe_dimensions");
    expect((error as RenderError).warnings).toHaveLength(1);
  });

  it("maps string rejections (Tauri ACL denials) to permission.denied", () => {
    const error = NativeErrorMapper.fromPayload("Command not allowed by ACL");
    expect((error as SecurityError).code).toBe("permission.denied");
  });

  it("maps unknown rejection values to native.unavailable", () => {
    const error = NativeErrorMapper.fromPayload(42);
    expect((error as SecurityError).code).toBe("native.unavailable");
  });

  it("maps a malformed security code to native.unavailable", () => {
    const error = NativeErrorMapper.fromPayload({
      kind: "security",
      code: "filesystem.read",
      message: "unexpected code",
    });

    expect((error as SecurityError).code).toBe("native.unavailable");
  });

  it("maps malformed security messages and fields to native.unavailable", () => {
    const malformedPayloads: unknown[] = [
      { kind: "security", code: "path.outside_scope" },
      { kind: "security", code: "path.outside_scope", message: 42 },
      {
        kind: "security",
        code: "path.outside_scope",
        message: "x",
        operation: { value: "document.open" },
      },
    ];

    for (const payload of malformedPayloads) {
      const error = NativeErrorMapper.fromPayload(payload);
      expect((error as SecurityError).code).toBe("native.unavailable");
    }
  });

  it("maps a malformed service payload to native.unavailable", () => {
    const error = NativeErrorMapper.fromPayload({ kind: "service", message: null });
    expect((error as SecurityError).code).toBe("native.unavailable");
  });

  it("preserves the camelCase ioKind tag of save_io failures", () => {
    const error = NativeErrorMapper.fromPayload({
      kind: "save_io",
      ioKind: "permission_denied",
      message: "cannot commit the document to disk",
    });

    expect(error).toBeInstanceOf(DocumentStoreError);
    const store = error as DocumentStoreError;
    expect(store.kind).toBe("save_io");
    expect(store.ioKind).toBe("permission_denied");
  });
});
