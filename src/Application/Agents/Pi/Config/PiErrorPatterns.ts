export const PI_AUTHENTICATION_PATTERN = /unauthor|invalid api key|incorrect api key|authentication|forbidden|login required|token expired|expired token|not logged in|re-?login|\b401\b|\b403\b/i;

export const PI_CONTEXT_LENGTH_PATTERN = /context length|context window|too many tokens|maximum context|token limit|reduce the length/i;

export const PI_CREDITS_PATTERN = /insufficient_quota|insufficient quota|exceeded your current quota|out of credits|billing|payment required|\b402\b/i;

export const PI_RATE_LIMIT_PATTERN = /rate limit|too many requests|overloaded|\b429\b/i;

export const PI_NETWORK_PATTERN = /network|failed to fetch|fetch failed|cors|timed? ?out|timeout|dns|connection|socket|econnrefused|enotfound|offline|connection reset/i;

export const PI_CONFIGURATION_PATTERN = /not configured|no api key|model not found|unknown model|invalid model|unsupported model/i;
