import {
  MCP_LOOPBACK_HOSTS,
  MCP_MAX_NAME_LENGTH,
  MCP_MAX_SECRET_REF_LENGTH,
  MCP_MAX_TIMEOUT_MS,
  MCP_MAX_URL_LENGTH,
  MCP_MIN_TIMEOUT_MS,
  MCP_SECRET_REF_PATTERN,
  MCP_SERVER_KEY_PATTERN,
} from "../Config/McpConfig";
import type { McpServerDraft } from "../Interfaces/McpServerDraft";
import type { McpServerIssue } from "../Interfaces/McpServerIssue";
import type { McpServerValidation } from "../Interfaces/McpServerValidation";
import type { McpValidationContext } from "../Interfaces/McpValidationContext";
import type { McpServerIssueCode } from "../Types/McpServerIssueCode";

// Remote endpoints must be HTTPS (plain HTTP only on loopback); URL-embedded credentials are rejected.
export class McpServerValidator
{
  static validate(draft: McpServerDraft, context: McpValidationContext): McpServerValidation
  {
    const issues: McpServerIssue[] = [];
    const serverId = draft.id ?? context.id;
    const stableKey = draft.stableKey.trim();
    const displayName = draft.displayName.trim();

    if (!MCP_SERVER_KEY_PATTERN.test(stableKey)) {
      issues.push(McpServerValidator.issue(serverId, "key-invalid"));
    }

    if (displayName.length === 0) {
      issues.push(McpServerValidator.issue(serverId, "name-required"));
    } else if (displayName.length > MCP_MAX_NAME_LENGTH) {
      issues.push(McpServerValidator.issue(serverId, "name-required"));
    }

    const url = McpServerValidator.validateUrl(draft.url, serverId, issues);
    const secretRef = McpServerValidator.validateSecretRef(draft, serverId, issues);

    if (!Number.isInteger(draft.timeoutMs) || draft.timeoutMs < MCP_MIN_TIMEOUT_MS || draft.timeoutMs > MCP_MAX_TIMEOUT_MS) {
      issues.push(McpServerValidator.issue(serverId, "timeout-invalid"));
    }

    if (issues.length > 0 || url === null) {
      return { valid: false, input: null, issues };
    }

    return {
      valid: true,
      input: {
        id: serverId,
        projectId: "",
        stableKey,
        displayName,
        url,
        enabled: draft.enabled,
        transportPolicy: draft.transportPolicy,
        authMode: draft.authMode,
        secretRef,
        timeoutMs: draft.timeoutMs,
        allowedTools: McpServerValidator.normalizeToolNames(draft.allowedTools),
        deniedTools: McpServerValidator.normalizeToolNames(draft.deniedTools) ?? [],
        createdAt: context.createdAt,
        updatedAt: context.now,
      },
      issues,
    };
  }

  private static validateUrl(url: string, serverId: string, issues: McpServerIssue[]): string | null
  {
    const trimmed = url.trim();

    if (trimmed.length === 0 || trimmed.length > MCP_MAX_URL_LENGTH) {
      issues.push(McpServerValidator.issue(serverId, "url-invalid"));

      return null;
    }

    let parsed: URL;

    try {
      parsed = new URL(trimmed);
    } catch {
      issues.push(McpServerValidator.issue(serverId, "url-invalid"));

      return null;
    }

    if (parsed.username.length > 0 || parsed.password.length > 0) {
      issues.push(McpServerValidator.issue(serverId, "url-credentials"));

      return null;
    }

    if (parsed.protocol === "https:") {
      return parsed.toString();
    }

    if (parsed.protocol === "http:" && MCP_LOOPBACK_HOSTS.has(parsed.hostname)) {
      return parsed.toString();
    }

    issues.push(McpServerValidator.issue(serverId, parsed.protocol === "http:" ? "url-insecure" : "url-invalid"));

    return null;
  }

  private static validateSecretRef(draft: McpServerDraft, serverId: string, issues: McpServerIssue[]): string | null
  {
    const reference = draft.secretRef?.trim() ?? "";

    if (draft.authMode === "none") {
      return null;
    }

    if (reference.length === 0 || reference.length > MCP_MAX_SECRET_REF_LENGTH || !MCP_SECRET_REF_PATTERN.test(reference)) {
      issues.push(McpServerValidator.issue(serverId, "secret-ref-invalid"));

      return null;
    }

    return reference;
  }

  private static normalizeToolNames(names: readonly string[] | null): readonly string[] | null
  {
    if (names === null) {
      return null;
    }

    return [...new Set(names.map((name) => name.trim()).filter((name) => name.length > 0))];
  }

  private static issue(serverId: string, code: McpServerIssueCode): McpServerIssue
  {
    return { code, serverId, detail: code };
  }
}
