import type { RasterFitLimits } from "../Interfaces/RasterFitLimits";

export const DOCUMENT_READ_BUDGETS = Object.freeze({
  summaryMaxChars: 4000,
  summaryMaxSelectionIds: 50,
  treeMaxNodes: 200,
  treeMaxChars: 16_000,
  wholeDocumentTreeMaxNodes: 100,
  wholeDocumentTreeMaxChars: 8000,
  findMaxResults: 20,
  findMaxChars: 8000,
  layerMaxBytes: 32_768,
  layerShapeMapEntries: 150,
  wholeDocumentMaxBytes: 12_288,
  renderSvgMaxBytes: 32_768,
  wholeDocumentRenderSvgMaxBytes: 12_288,
  renderDefaultLongestSide: 768,
  renderMaxDimension: 1568,
  renderMaxPixels: 1_048_576,
  styleHintMaxColors: 8,
  // Bounds traversal so adversarial documents stay finite; the explicit stack never relies on recursion.
  treeMaxVisits: 100_000,
});

export const DOCUMENT_READ_RENDER_LIMITS: RasterFitLimits = Object.freeze({
  defaultLongestSide: DOCUMENT_READ_BUDGETS.renderDefaultLongestSide,
  maxDimension: DOCUMENT_READ_BUDGETS.renderMaxDimension,
  maxPixels: DOCUMENT_READ_BUDGETS.renderMaxPixels,
});

export const WHOLE_DOCUMENT_ID = "document";

export const MAX_RENDER_REQUEST_DIMENSION = 16_384;
