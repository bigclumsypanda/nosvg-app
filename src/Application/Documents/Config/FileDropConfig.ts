export const REFERENCE_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "ico"]);

export const SVG_TEXT_PROLOG = /^(?:\uFEFF|\s+|<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)*/i;

export const SVG_TEXT_ROOT = /^<svg[\s/>]/i;
