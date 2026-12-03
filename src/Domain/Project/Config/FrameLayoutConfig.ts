import { PROJECT_LIMITS } from "./ProjectLimits";

export const FRAME_LAYOUT_CONFIG = {
  gap: PROJECT_LIMITS.minFrameGap,
  maxPushOperations: 1024,
  maxPlacementCandidates: 64,
  placementStridePadding: 0,
} as const;
