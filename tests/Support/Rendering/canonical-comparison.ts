export const PRODUCT_SUBSET_FEATURES = [
  "gradient",
  "pattern",
  "clip",
  "mask",
  "filter",
  "marker",
  "text",
] as const;

export const MEAN_ABS_CHANNEL_BUDGET = 2.0;

export const BASELINE_WIDTH = 96;
export const BASELINE_HEIGHT = 96;

export const PRODUCT_SUBSET_FIXTURE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + "<defs>"
  + '<linearGradient id="paint"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>'
  + '<pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="2" fill="#fff"/></pattern>'
  + '<clipPath id="clip"><rect x="10" y="10" width="80" height="80" rx="8"/></clipPath>'
  + '<mask id="mask"><rect width="100" height="100" fill="white"/><circle cx="50" cy="50" r="18" fill="black"/></mask>'
  + '<filter id="soft"><feGaussianBlur stdDeviation="1"/></filter>'
  + '<marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z"/></marker>'
  + "</defs>"
  + '<g clip-path="url(#clip)" mask="url(#mask)">'
  + '<rect width="100" height="100" fill="url(#paint)"/>'
  + '<rect x="10" y="10" width="80" height="80" fill="url(#dots)" filter="url(#soft)"/>'
  + '<path d="M15 80 L85 20" stroke="#000" marker-end="url(#arrow)"/>'
  + '<text x="50" y="95" font-size="8" text-anchor="middle">baseline</text>'
  + "</g>"
  + "</svg>";

export function meanAbsChannelDiff(a: Uint8Array, b: Uint8Array): number
{
  if (a.length !== b.length) {
    throw new Error("compared buffers must match");
  }

  if (a.length === 0) {
    throw new Error("compared buffers must not be empty");
  }

  let total = 0;

  for (let index = 0; index < a.length; index += 1) {
    total += Math.abs(a[index]! - b[index]!);
  }

  return total / a.length;
}

export function isWithinChannelBudget(a: Uint8Array, b: Uint8Array): boolean
{
  return meanAbsChannelDiff(a, b) <= MEAN_ABS_CHANNEL_BUDGET;
}
