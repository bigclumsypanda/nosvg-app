export const CHAT_ATTACHMENT_TOOL_CONFIG = Object.freeze({
  documentExcerptChars: 12_000,
  svgMediaType: "image/svg+xml",
  unplaceableMediaTypes: ["image/gif"] as readonly string[],
  imageDataUrl: /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/,
  commitSummary: "Agent: place chat attachment",
  placeToolName: "place_chat_attachment",
});
