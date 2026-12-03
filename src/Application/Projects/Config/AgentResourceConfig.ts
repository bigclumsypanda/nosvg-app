import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";

import type { ProjectInstructions } from "../Interfaces/ProjectInstructions";

export const MAX_PROJECT_INSTRUCTIONS_LENGTH = 20_000;

export const MAX_SKILL_BODY_LENGTH = 64_000;

export const MAX_SKILL_RESOURCE_PATH_LENGTH = 256;

export const MAX_SKILL_RESOURCE_COUNT = PROJECT_LIMITS.maxSkillResourcesPerSkill;

export const MAX_SKILL_RESOURCE_BYTES = 64_000;

export const MAX_SKILL_RESOURCE_TOTAL_BYTES = 256_000;

export const DEFAULT_SKILL_RESOURCE_CONTENT_TYPE = "text/markdown";

export const MAX_SKILL_RESOURCE_CONTENT_TYPE_LENGTH = 128;

export const SKILL_RESOURCE_PATH_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9._/-]*[A-Za-z0-9])?$/;

export const SKILL_RESOURCE_CONTENT_TYPE_PATTERN = /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/;

export const DEFAULT_INSTRUCTIONS: ProjectInstructions = { markdown: "", enabled: true, updatedAt: null };
