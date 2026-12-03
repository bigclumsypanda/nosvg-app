import type { AgentProjectReferences } from "./AgentProjectReferences";

export interface AgentProjectSkillCatalogEntry
{
  readonly name: string;
  readonly description: string;
}

export interface AgentProjectSkillResourceIndexEntry
{
  readonly path: string;
  readonly contentType: string;
}

export interface AgentProjectSkillDocument
{
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly resources: readonly AgentProjectSkillResourceIndexEntry[];
}

export interface AgentProjectSkillResourceDocument
{
  readonly path: string;
  readonly contentType: string;
  readonly content: string;
}

export interface AgentProjectResources
{
  readonly instructions: string;
  readonly skills: readonly AgentProjectSkillCatalogEntry[];
  readonly loadSkill: (name: string) => Promise<AgentProjectSkillDocument | null>;
  readonly readSkillResource: (skill: string, path: string) => Promise<AgentProjectSkillResourceDocument | null>;
  readonly references: AgentProjectReferences | null;
}
