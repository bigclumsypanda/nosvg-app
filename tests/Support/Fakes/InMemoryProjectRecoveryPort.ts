import type { ProjectRecoveryPort } from "@/Application/Ports/Interfaces/ProjectRecoveryPort";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectRecoveryMeta } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryMeta";
import type { ProjectRecoverySnapshotInput } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoverySnapshotInput";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

export class InMemoryProjectRecoveryPort implements ProjectRecoveryPort
{
  private readonly snapshots = new Map<string, { project: ProjectFile; meta: ProjectRecoveryMeta }>();
  writes = 0;

  async writeProjectRecovery(input: ProjectRecoverySnapshotInput): Promise<void>
  {
    await Promise.resolve();
    ProjectFileSerializer.assertRoundTrips(input.project, input.project.updatedAt);
    this.writes += 1;

    const meta: ProjectRecoveryMeta = {
      schema: 1,
      projectId: input.project.id,
      projectName: input.project.name,
      revision: input.revision,
      persistedRevision: input.persistedRevision,
      snapshotAt: new Date().toISOString(),
      canonicalPath: input.canonicalPath,
    };

    this.snapshots.set(input.project.id, { project: input.project, meta });
  }

  async openProjectRecovery(projectId: ProjectId): Promise<{ readonly project: ProjectFile; readonly meta: ProjectRecoveryMeta }>
  {
    await Promise.resolve();
    const entry = this.snapshots.get(projectId);

    if (entry === undefined) {
      throw new Error(`no recovery snapshot for project '${projectId}'`);
    }

    ProjectFileSerializer.assertRoundTrips(entry.project, entry.project.updatedAt);

    return { project: entry.project, meta: entry.meta };
  }

  async listProjectRecovery(): Promise<{ readonly records: readonly ProjectRecoveryMeta[]; readonly diagnostics: readonly string[] }>
  {
    await Promise.resolve();

    return { records: [...this.snapshots.values()].map((entry) => entry.meta), diagnostics: [] };
  }

  async retireProjectRecovery(projectId: ProjectId, persistedRevision: number): Promise<void>
  {
    await Promise.resolve();
    const entry = this.snapshots.get(projectId);

    if (entry === undefined) {
      return;
    }

    if (entry.meta.revision <= persistedRevision) {
      this.snapshots.delete(projectId);
    }
  }

  async deleteProjectRecovery(projectId: ProjectId): Promise<void>
  {
    await Promise.resolve();
    this.snapshots.delete(projectId);
  }

  async runProjectRecoveryRetention(): Promise<{ readonly removed: number; readonly remaining: number }>
  {
    await Promise.resolve();

    return { removed: 0, remaining: this.snapshots.size };
  }

  seed(project: ProjectFile, meta: ProjectRecoveryMeta): void
  {
    this.snapshots.set(project.id, { project, meta });
  }
}
