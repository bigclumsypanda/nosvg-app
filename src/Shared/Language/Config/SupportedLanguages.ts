export const SUPPORTED_LANGUAGES = ["en"] as const;

export const DEFAULT_LANGUAGE = "en";

export const SUPPORTED_LANGUAGE_SET: ReadonlySet<string> = new Set<string>(SUPPORTED_LANGUAGES);
