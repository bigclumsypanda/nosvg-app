export type AgentEntries = {
  readonly instructions: string | null;
  readonly skillsIndex: string | null;
  readonly skillBodies: Readonly<Record<string, string>>;
  readonly skillResources: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly mcp: string | null;
  readonly settings: string | null;
  readonly referencesIndex: string | null;
  readonly referenceImages: Readonly<Record<string, Uint8Array>>;
};
