import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { ProjectRecoveryMeta } from "../Interfaces/ProjectRecoveryMeta";

export class RecoveryCopyId
{
  static async of(meta: Pick<ProjectRecoveryMeta, "projectId" | "snapshotAt">): Promise<ProjectId>
  {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`recovery-copy:${meta.projectId}:${meta.snapshotAt}`)));
    const hex = Array.from(digest.slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");

    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${((Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${hex.slice(18, 20)}-${
      hex.slice(20, 32)
    }` as ProjectId;
  }
}
