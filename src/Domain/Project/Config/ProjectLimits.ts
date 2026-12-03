export const PROJECT_LIMITS = {
  maxPacksPerProject: 64,
  maxFramesPerPack: 4096,
  minFrameSize: 8,
  maxFrameSize: 16384,
  maxFrameCoord: 1000000,
  minFrameGap: 32,
  maxNameLength: 128,
  maxInstructionsBytes: 65536,
  maxSkillBodyBytes: 65536,
  maxSkillResourcesPerSkill: 32,
  maxMcpServersPerProject: 16,
} as const;

export const PROJECT_ENTRY_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
