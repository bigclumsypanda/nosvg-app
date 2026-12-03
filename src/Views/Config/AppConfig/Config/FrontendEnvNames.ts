export const SAFE_FRONTEND_ENV_NAMES = ["VITE_APP_NAME", "VITE_APP_ENV", "VITE_APP_DEBUG"] as const;

export const SAFE_FRONTEND_ENV_NAME_SET: ReadonlySet<string> = new Set(SAFE_FRONTEND_ENV_NAMES);
