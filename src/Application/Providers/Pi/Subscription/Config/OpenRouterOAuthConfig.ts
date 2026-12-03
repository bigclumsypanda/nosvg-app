export const OPENROUTER_AUTHORIZE_URL = "https://openrouter.ai/auth";
export const OPENROUTER_KEY_URL = "https://openrouter.ai/api/v1/auth/keys";
// OpenRouter sends no `state` back: a random callback path keeps stray requests out instead.
export const OPENROUTER_CALLBACK_PATH_PREFIX = "/oauth/callback/";
