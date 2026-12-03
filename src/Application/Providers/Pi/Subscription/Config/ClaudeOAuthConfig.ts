export const CLAUDE_AUTHORIZE_URL = "https://claude.ai/oauth/authorize";
export const CLAUDE_TOKEN_URL = "https://platform.claude.com/v1/oauth/token";
export const CLAUDE_CLIENT_ID = "9d1c250a-e61b-44d9-88ed-5944d1962f0e";
export const CLAUDE_SCOPES = "org:create_api_key user:profile user:inference user:sessions:claude_code user:mcp_servers user:file_upload";
export const CLAUDE_REDIRECT_PORT = 53692;
export const CLAUDE_REDIRECT_PATH = "/callback";
export const CLAUDE_REDIRECT_URI = `http://localhost:${CLAUDE_REDIRECT_PORT}${CLAUDE_REDIRECT_PATH}`;
