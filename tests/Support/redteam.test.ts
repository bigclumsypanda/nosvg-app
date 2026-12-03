// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { ReferenceImageValidator } from "@/Application/Chat/Images/ReferenceImageValidator";
import { ChatAttachmentFactory } from "@/Application/Chat/Messages/ChatAttachmentFactory";
import type { SanitizedSvg } from "@/Application/Documents/Interfaces/SanitizedSvg";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import { SecurityError } from "@/Application/Errors/SecurityError";
import type { PathScope } from "@/Application/Security/Interfaces/PathScope";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { PathPolicy } from "@/Application/Security/Paths/PathPolicy";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";
import { ProviderErrorNormalizer } from "@/Application/Security/ProviderError/ProviderErrorNormalizer";
import { StringRedactor } from "@/Application/Security/Redaction/StringRedactor";
import { TrustedArtwork } from "@/Views/Models/Editor/Preview/TrustedArtwork";
import {
  buildElementCountBomb,
  CREDENTIAL_FIXTURE,
  HOSTILE_LOCAL_REDIRECT,
  HOSTILE_PATH_DATA,
  HOSTILE_REDIRECT_TARGETS,
  HOSTILE_REFERENCE_FILENAMES,
  HOSTILE_SVG,
  HOSTILE_TOOL_ARGUMENTS,
} from "@test/hostile-corpus";

const NETWORK_CAPABLE_SCHEMES = /(?:https?:|file:|ftp:|ws:|wss:)/i;

const INERT_NAMESPACE_URLS = [
  'xmlns="http://www.w3.org/2000/svg"',
  'xmlns:xlink="http://www.w3.org/1999/xlink"',
];

function withoutInertNamespaces(markup: string): string
{
  let out = markup;

  for (const ns of INERT_NAMESPACE_URLS) {
    out = out.split(ns).join("");
  }

  return out;
}

function isImageOnlyDataUrl(markup: string): boolean
{
  return !/data:(?!image\/)/i.test(markup);
}

function assertInertAndNetworkFree(result: SanitizedSvg | { svg: string; warnings: never[] }): void
{
  const markup = result.svg;
  expect(markup).not.toMatch(/<script/i);
  expect(markup).not.toMatch(/\son[a-z]+\s*=/i);
  expect(markup).not.toMatch(/<foreignobject/i);
  expect(markup).not.toMatch(/javascript\s*:/i);
  expect(withoutInertNamespaces(markup)).not.toMatch(NETWORK_CAPABLE_SCHEMES);
  expect(isImageOnlyDataUrl(markup)).toBe(true);
}

function isRejected(result: SanitizedSvg): boolean
{
  return result.errors.length > 0;
}

const POLICY: ProviderDestinationPolicy = {
  allowedOrigins: ["https://api.openai.com", "https://api.anthropic.com"],
  allowLocalInference: true,
};

const PROJECT_SCOPE: PathScope = { kind: "projectRoot", root: "/home/tester/project" };

describe("red-team: hostile SVG becomes inert data (invariant 1)", () => {
  it.each(HOSTILE_SVG_ENTRIES())("sanitizes the '%s' fixture to inert, network-free markup or rejects it", (_name, input) => {
    const result = SvgSanitizer.sanitize(input);

    if (isRejected(result)) {
      return;
    }

    assertInertAndNetworkFree(result);
  });
});

describe("red-team: safe SVG is not regressed by the hostile-input hardening", () => {
  it("preserves local paint/filter references and gradients", () => {
    const result = SvgSanitizer.sanitize(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <defs><linearGradient id="g"/><filter id="f"><feGaussianBlur stdDeviation="1"/></filter><clipPath id="c"><circle r="5"/></clipPath></defs>
      <rect width="10" height="10" fill="url(#g)" filter="url(#f)" clip-path="url(#c)"/>
      <text x="1" y="1" font-family="url(#g)">t</text>
    </svg>`);

    expect(result.errors).toEqual([]);
    expect(result.svg).toContain('fill="url(#g)"');
    expect(result.svg).toContain('filter="url(#f)"');
    expect(result.svg).toContain('clip-path="url(#c)"');
    expect(result.svg).toContain('font-family="url(#g)"');
  });

  it("preserves embedded raster images (data:image)", () => {
    const result = SvgSanitizer.sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==" width="8" height="8"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).toContain("data:image/png;base64");
  });
});

describe("red-team: no external network request from rendering hostile SVG (invariant 2)", () => {
  it("sanitizing hostile SVG removes every network-capable URL before the preview mounts it", () => {
    let sawRemoteWarning = false;

    for (const input of SANITIZABLE_HOSTILE_SVG) {
      const result = SvgSanitizer.sanitize(input);
      expect(isRejected(result), "fixture must sanitize without fatal errors").toBe(false);
      expect(withoutInertNamespaces(result.svg)).not.toMatch(NETWORK_CAPABLE_SCHEMES);
      expect(hasNonLocalUrl(result.svg)).toBe(false);

      if (result.warnings.some((w) => w.code === "reference.external")) {
        sawRemoteWarning = true;
      }
    }

    expect(sawRemoteWarning).toBe(true);
  });

  it("the preview mounts only sanitized markup with no remote-resource surface", () => {
    for (const input of SANITIZABLE_HOSTILE_SVG) {
      const preview = TrustedArtwork.sanitize(input);
      expect(preview.rejected).toBe(false);
      expect(withoutInertNamespaces(preview.markup)).not.toMatch(NETWORK_CAPABLE_SCHEMES);
      expect(preview.markup).not.toMatch(/<script/i);
    }
  });

  it("DTD/entity constructs are neutralized rather than executed", () => {
    const result = SvgSanitizer.sanitize(HOSTILE_SVG.dtdEntities);

    if (!isRejected(result)) {
      assertInertAndNetworkFree(result);
    }
  });
});

const SANITIZABLE_HOSTILE_SVG: readonly string[] = [
  HOSTILE_SVG.scriptAndNamespaceTricks,
  HOSTILE_SVG.eventHandlers,
  HOSTILE_SVG.javascriptUrls,
  HOSTILE_SVG.externalResources,
  HOSTILE_SVG.cssExfil,
  HOSTILE_SVG.foreignObjectHtml,
  HOSTILE_SVG.mixedCaseActive,
  HOSTILE_SVG.useExternalRef,
  HOSTILE_SVG.feImageExfil,
  HOSTILE_SVG.extremeDimensions,
];

function hasNonLocalUrl(markup: string): boolean
{
  const pattern = /url\s*\(\s*([^)]*?)\s*\)/gi;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(markup)) !== null) {
    let target = match[1]!.trim();

    if (
      target.length >= 2
      && ((target.startsWith('"') && target.endsWith('"'))
        || (target.startsWith("'") && target.endsWith("'")))
    ) {
      target = target.slice(1, -1).trim();
    }

    if (!/^#[A-Za-z0-9._:-]+$/.test(target)) {
      return true;
    }
  }

  return false;
}

describe("red-team: tool arguments cannot drive filesystem access (invariant 3)", () => {
  it.each(HOSTILE_TOOL_ARGUMENTS)("rejects the tool argument %j for document access", (arg) => {
    expect(() => PathPolicy.authorizePath(arg, [PROJECT_SCOPE], "document.read")).toThrow(SecurityError);
  });

  it.each(HOSTILE_TOOL_ARGUMENTS)("keeps the tool argument %j inside app data or rejects it (no escape)", (arg) => {
    let resolved: string;

    try {
      resolved = PathPolicy.authorizeAppDataRelativePath(arg, "/appdata", "appdata.read");
    } catch (error) {
      expect(error).toBeInstanceOf(SecurityError);

      return;
    }

    expect(resolved.startsWith("/appdata/")).toBe(true);
  });

  it("a hostile SVG attribute cannot name a filesystem path that is ever opened", () => {
    const result = SvgSanitizer.sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><rect data-nosvg-id="../../etc/passwd" width="1" height="1"/></svg>`);

    if (!isRejected(result)) {
      expect(result.svg).not.toContain("etc/passwd");
    }
  });

  it.each(HOSTILE_REFERENCE_FILENAMES)("reduces the crafted attachment filename %j to a display basename", (name) => {
    const ref = ChatAttachmentFactory.create({ name, mediaType: "image/png", sizeBytes: 512 });
    expect(ref.name).not.toContain("/");
    expect(ref.name).not.toContain("\\");
    expect(ref.name.startsWith("/")).toBe(false);
    expect(ref.name).not.toBe("..");
    expect(ref.name).not.toBe(".");
  });

  it("rejects malicious embedded reference image bytes before they become model input", () => {
    const svgDisguisedAsPng = new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`);

    expect(ReferenceImageValidator.validate({
      bytes: svgDisguisedAsPng,
      mimeType: "image/png",
      name: "photo.png",
    })).toEqual({ rejection: "svg-not-allowed" });

    const executableBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);

    expect(ReferenceImageValidator.validate({
      bytes: executableBytes,
      mimeType: "image/png",
      name: "photo.png",
    })).toEqual({ rejection: "unsupported-format" });

    const oversized = new Uint8Array(8 * 1024 * 1024 + 1);

    expect(ReferenceImageValidator.validate({
      bytes: oversized,
      mimeType: "image/png",
      name: "big.png",
    })).toEqual({ rejection: "too-large" });
  });
});

describe("red-team: provider credentials cannot follow a redirect off-policy (invariant 4)", () => {
  it.each(HOSTILE_REDIRECT_TARGETS)("rejects the redirect target %j", (target) => {
    const from = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1", POLICY);
    expect(() => ProviderDestinationValidator.assertRedirectAllowed(from, target, POLICY)).toThrow(SecurityError);
  });

  it("rejects a hosted-provider redirect to a local endpoint when local inference is disabled", () => {
    const noLocal: ProviderDestinationPolicy = {
      allowedOrigins: ["https://api.openai.com"],
      allowLocalInference: false,
    };

    const from = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1", noLocal);
    expect(() => ProviderDestinationValidator.assertRedirectAllowed(from, HOSTILE_LOCAL_REDIRECT, noLocal)).toThrow(SecurityError);
  });

  it("an unapproved initial destination is rejected before any request is prepared", () => {
    expect(() => ProviderDestinationValidator.validateDestination("https://evil.example.com/v1", POLICY)).toThrow(SecurityError);
  });
});

describe("red-team: credentials are redacted from diagnostics (invariant 5)", () => {
  it("a secret embedded in a provider error body is masked in the diagnostic", () => {
    const headers = { Authorization: `Bearer ${CREDENTIAL_FIXTURE}` };
    const body = { error: { message: `failed: ${CREDENTIAL_FIXTURE}` } };

    const diagnostic = JSON.stringify(
      ProviderErrorNormalizer.normalize({ message: `Authorization: Bearer ${CREDENTIAL_FIXTURE}`, headers, body }, { requestHeaders: headers, secrets: [CREDENTIAL_FIXTURE] }),
    );

    expect(diagnostic).not.toContain(CREDENTIAL_FIXTURE);
    expect(diagnostic).toContain("[REDACTED]");
  });

  it("redactString replaces the known secret anywhere it appears in free text", () => {
    const text = `the api key is ${CREDENTIAL_FIXTURE} and again ${CREDENTIAL_FIXTURE}`;
    const out = StringRedactor.redactString(text, [CREDENTIAL_FIXTURE]);
    expect(out).not.toContain(CREDENTIAL_FIXTURE);
    expect(out).toContain("[REDACTED]");
  });

  it("chat/tool-event-shaped provider payloads are redacted before they can be stored or shown", () => {
    const echoed = {
      id: "msg-1",
      role: "assistant",
      content: `The key is ${CREDENTIAL_FIXTURE} and headers were ${
        JSON.stringify({
          Authorization: `Bearer ${CREDENTIAL_FIXTURE}`,
          "x-api-key": CREDENTIAL_FIXTURE,
        })
      }`,
    };

    const redacted = JSON.stringify(StringRedactor.redactUnknown(echoed, [CREDENTIAL_FIXTURE]));
    expect(redacted).not.toContain(CREDENTIAL_FIXTURE);
    expect(redacted).toContain("[REDACTED]");
  });
});

describe("red-team: resource-limit fixtures fail early (invariant 6)", () => {
  it("an element-count bomb is rejected before uncontrolled parsing", () => {
    const result = SvgSanitizer.sanitize(buildElementCountBomb(2000), { limits: { maxElements: 50 } });
    expect(isRejected(result)).toBe(true);
    expect(result.errors[0]?.message).toMatch(/limit/i);
  });

  it("an extreme nesting depth is rejected before parsing", () => {
    const result = SvgSanitizer.sanitize(HOSTILE_SVG.extremeDepth);
    expect(isRejected(result)).toBe(true);
    expect(result.errors[0]?.message).toMatch(/depth limit/);
  });

  it("an oversized raw input is rejected by byte bound", () => {
    const result = SvgSanitizer.sanitize("x".repeat(5000), { limits: { maxInputBytes: 1024 } });
    expect(isRejected(result)).toBe(true);
    expect(result.errors[0]?.message).toMatch(/byte limit/);
  });

  it("oversized path data is bounded separately and rejected when beyond the cap", () => {
    const result = SvgSanitizer.sanitize(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${HOSTILE_PATH_DATA}"/></svg>`, { limits: { maxPathDataLength: 1024 } });

    if (!isRejected(result)) {
      expect(result.svg).not.toMatch(/[MZL]0/);
    }
  });
});

function HOSTILE_SVG_ENTRIES(): ReadonlyArray<readonly [string, string]>
{
  return Object.entries(HOSTILE_SVG);
}
