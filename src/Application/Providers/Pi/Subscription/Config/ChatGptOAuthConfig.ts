export const CHATGPT_AUTHORIZE_URL = "https://auth.openai.com/oauth/authorize";
export const CHATGPT_TOKEN_URL = "https://auth.openai.com/oauth/token";
export const CHATGPT_CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
export const CHATGPT_SCOPE = "openid profile email offline_access";
export const CHATGPT_ORIGINATOR = "pi";
export const CHATGPT_ACCOUNT_CLAIM = "https://api.openai.com/auth";
// Must match upstream Pi's REDIRECT_URI exactly: the provider rejects a dynamic port before any login screen.
export const CHATGPT_REDIRECT_PORT = 1455;
export const CHATGPT_REDIRECT_PATH = "/auth/callback";
export const CHATGPT_REDIRECT_URI = `http://localhost:${CHATGPT_REDIRECT_PORT}${CHATGPT_REDIRECT_PATH}`;
