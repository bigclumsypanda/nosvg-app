export const MCP_SERVER_GATEWAY = Object.freeze({
  maxConcurrentCalls: 4,
  maxDescriptionChars: 1_024,
  maxToolNamesListed: 8,
});

export const MCP_SERVER_GATEWAY_AUTH_FAILURE = /\b(401|403)\b|unauthori[sz]ed|forbidden|sign[ -]?in|re-?authenticat|invalid[_ ]token|expired[_ ]token/iu;

export const MCP_SERVER_GATEWAY_RECONNECT_HINT = "Open NoSVG → Project → MCP servers to reconnect or sign in to this server, then call the tool again.";
