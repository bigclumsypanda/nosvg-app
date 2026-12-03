import type { ProjectMcpServerSnapshot } from "@/Domain/Project/Interfaces/ProjectMcpServerSnapshot";
import type { ProjectSkillResourceSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillResourceSnapshot";
import type { ProjectSkillSnapshot } from "@/Domain/Project/Interfaces/ProjectSkillSnapshot";

export class AgentLibraryEntryCodec
{
  static encodeSkill(skill: ProjectSkillSnapshot): string
  {
    return JSON.stringify(skill);
  }

  static encodeMcpServer(server: ProjectMcpServerSnapshot): string
  {
    return JSON.stringify(server);
  }

  static decodeSkill(text: string): ProjectSkillSnapshot | null
  {
    const value = AgentLibraryEntryCodec.object(text);

    if (value === null || !AgentLibraryEntryCodec.strings(value, ["id", "name", "description", "bodyMarkdown", "createdAt", "updatedAt"])) {
      return null;
    }

    if (typeof value["enabled"] !== "boolean" || typeof value["position"] !== "number" || !Array.isArray(value["resources"])) {
      return null;
    }

    const resources = (value["resources"] as readonly unknown[]).filter((resource): resource is ProjectSkillResourceSnapshot =>
      typeof resource === "object" && resource !== null && AgentLibraryEntryCodec.strings(resource as Readonly<Record<string, unknown>>, ["relativePath", "content", "contentType", "createdAt"])
    );

    return { ...(value as unknown as ProjectSkillSnapshot), resources };
  }

  static decodeMcpServer(text: string): ProjectMcpServerSnapshot | null
  {
    const value = AgentLibraryEntryCodec.object(text);

    if (value === null || !AgentLibraryEntryCodec.strings(value, ["id", "stableKey", "displayName", "url", "authMode", "transportPolicy", "createdAt", "updatedAt"])) {
      return null;
    }

    const valid = typeof value["enabled"] === "boolean"
      && typeof value["timeoutMs"] === "number"
      && Array.isArray(value["deniedTools"])
      && (value["allowedTools"] === null || Array.isArray(value["allowedTools"]))
      && (value["secretRef"] === null || typeof value["secretRef"] === "string");

    return valid ? value as unknown as ProjectMcpServerSnapshot : null;
  }

  private static object(text: string): Readonly<Record<string, unknown>> | null
  {
    try {
      const value: unknown = JSON.parse(text);

      return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Readonly<Record<string, unknown>> : null;
    } catch {
      return null;
    }
  }

  private static strings(value: Readonly<Record<string, unknown>>, keys: readonly string[]): boolean
  {
    return keys.every((key) => typeof value[key] === "string");
  }
}
