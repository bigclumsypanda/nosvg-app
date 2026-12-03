import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

import type { PersistenceStatus } from "../Types/PersistenceStatus";

export type ProjectRevisionEvent =
  | {
    readonly type: "project-revision";
    readonly revision: number;
    readonly scope: string;
    readonly summary: string;
  }
  | { readonly type: "project-persisted"; readonly revision: number; readonly path: string | null; readonly missingFiles?: readonly string[] }
  | {
    readonly type: "project-persistence";
    readonly revision: number;
    readonly status: PersistenceStatus;
  }
  | {
    readonly type: "project-identity";
    readonly revision: number;
    readonly scope: string;
    readonly summary: string;
  }
  | {
    readonly type: "project-branched";
    readonly revision: number;
    readonly previousId: ProjectId;
    readonly id: ProjectId;
    readonly path: string;
  };
