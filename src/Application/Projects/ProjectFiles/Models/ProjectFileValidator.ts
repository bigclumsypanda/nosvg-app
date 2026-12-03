import { LEGACY_DOCUMENT_FORMAT_ID } from "@/Domain/Project/Config/ProjectFormat";
import type { ProjectManifest } from "@/Domain/Project/Interfaces/ProjectManifest";
import { ProjectManifestValidator } from "@/Domain/Project/Models/ProjectManifestValidator";

import { CanonicalJson } from "./CanonicalJson";

export class ProjectFileValidator
{
  static parseManifest(manifestJson: string): ProjectManifest
  {
    const value = CanonicalJson.parse(manifestJson) as {
      readonly format?: { readonly id?: unknown; readonly version?: unknown };
    };

    if (value.format?.id === LEGACY_DOCUMENT_FORMAT_ID) {
      throw new Error("unsupported pre-project format: single-document .nosvg is not a project file");
    }

    const manifest = value as ProjectManifest;
    ProjectManifestValidator.assertValid(manifest);

    return manifest;
  }

  static assertNoSecrets(agentMcpJson: string | null): void
  {
    if (agentMcpJson === null) {
      return;
    }

    const lowered = agentMcpJson.toLowerCase();

    if (lowered.includes('"secret"') && !lowered.includes('"secretref"')) {
      throw new Error("project archive must not contain literal secrets");
    }

    if (lowered.includes("bearer ") && lowered.includes("eyj")) {
      throw new Error("project archive must not contain literal tokens");
    }
  }
}
