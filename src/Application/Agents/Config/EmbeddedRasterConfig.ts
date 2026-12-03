export const EMBEDDED_RASTER_CONFIG = Object.freeze({
  scheme: "nosvg:embedded/",
  dataUriPattern: /data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+/g,
  tokenPattern: /nosvg:embedded\/([a-z0-9]+-[a-z0-9]+)/g,
  minElidedLength: 256,
});
