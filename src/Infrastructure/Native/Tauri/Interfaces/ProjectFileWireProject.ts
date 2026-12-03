import type { ProjectFileWireFrame } from "./ProjectFileWireFrame";
import type { ProjectReferenceWireEntries } from "./ProjectReferenceWireEntries";

export type ProjectFileWireProject = {
  readonly manifest: unknown;
  readonly frames: Record<string, ProjectFileWireFrame>;
  readonly instructions?: string | null;
  readonly skillsIndex?: string | null;
  readonly skillBodies?: Record<string, string>;
  readonly skillResources?: Record<string, Record<string, string>>;
  readonly mcp?: string | null;
  readonly agentSettings?: string | null;
  readonly references?: ProjectReferenceWireEntries;
  readonly filesIndex?: string | null;
};
