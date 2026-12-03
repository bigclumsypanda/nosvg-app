import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectRecoveryMeta } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryMeta";
import type { ProjectRecoverySnapshotInput } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoverySnapshotInput";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const projectRecoveryMockMethods = {
  async writeProjectRecovery(this: MockNativeBridge, input: ProjectRecoverySnapshotInput): Promise<void>
  {
    this.calls.push("writeProjectRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    ProjectFileSerializer.assertRoundTrips(input.project, input.project.updatedAt);

    const meta: ProjectRecoveryMeta = {
      schema: 1,
      projectId: input.project.id,
      projectName: input.project.name,
      revision: input.revision,
      persistedRevision: input.persistedRevision,
      snapshotAt: new Date().toISOString(),
      canonicalPath: input.canonicalPath,
    };

    this.projectRecoveryStore.set(input.project.id, { project: input.project, meta });
  },

  async openProjectRecovery(this: MockNativeBridge, projectId: ProjectId): Promise<{ readonly project: ProjectFile; readonly meta: ProjectRecoveryMeta }>
  {
    this.calls.push("openProjectRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const entry = this.projectRecoveryStore.get(projectId);

    if (entry === undefined) {
      return Promise.reject(new Error(`no recovery snapshot for project '${projectId}'`));
    }

    return { project: entry.project, meta: entry.meta };
  },

  async listProjectRecovery(this: MockNativeBridge): Promise<{ readonly records: readonly ProjectRecoveryMeta[]; readonly diagnostics: readonly string[] }>
  {
    this.calls.push("listProjectRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const records = [...this.projectRecoveryStore.values()].map((entry) => entry.meta);

    return { records, diagnostics: [] };
  },

  async retireProjectRecovery(this: MockNativeBridge, projectId: ProjectId, persistedRevision: number): Promise<void>
  {
    this.calls.push("retireProjectRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const entry = this.projectRecoveryStore.get(projectId);

    if (entry !== undefined && entry.meta.revision <= persistedRevision) {
      this.projectRecoveryStore.delete(projectId);
    }
  },

  async deleteProjectRecovery(this: MockNativeBridge, projectId: ProjectId): Promise<void>
  {
    this.calls.push("deleteProjectRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.projectRecoveryStore.delete(projectId);
  },

  async runProjectRecoveryRetention(this: MockNativeBridge): Promise<{ readonly removed: number; readonly remaining: number }>
  {
    this.calls.push("runProjectRecoveryRetention");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return { removed: 0, remaining: this.projectRecoveryStore.size };
  },
};
