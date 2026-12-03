import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";

import type { ProjectFileWireProject } from "./ProjectFileWireProject";

export type ProjectFileWireOpen = {
  readonly path: string;
  readonly project: ProjectFileWireProject;
  readonly fingerprint: DocumentFingerprint;
};
