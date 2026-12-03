export const PROJECT_REFERENCE_LIMITS = {
  maxCount: 32,
  maxNameLength: 64,
  maxDescriptionLength: 1000,
  maxImageBytes: 3 * 1024 * 1024,
  maxTotalBytes: 24 * 1024 * 1024,
  maxImageDimension: 1568,
} as const;

export const PROJECT_REFERENCE_LIST_PAGING = {
  defaultLimit: 20,
  maxLimit: 50,
} as const;
