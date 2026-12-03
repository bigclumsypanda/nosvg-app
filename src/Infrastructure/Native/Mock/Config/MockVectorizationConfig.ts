import type { VectorizeComparison } from "@/Application/Ports/Interfaces/VectorizeComparison";
import type { VectorizeTrace } from "@/Application/Ports/Interfaces/VectorizeTrace";

export const MOCK_VECTORIZE_MARKS_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";

export const MOCK_VECTORIZE_TRACE: Omit<VectorizeTrace, "handle"> = {
  width: 100,
  height: 100,
  palette: ["#2b4c8c", "#f2a65a"],
  regions: [
    { id: "r0", color: "#2b4c8c", areaPct: 80, bbox: [10, 10, 80, 80], labelPoint: [20, 20], holes: 0, neighbors: ["r1"], z: 0, small: false },
    { id: "r1", color: "#f2a65a", areaPct: 12.57, bbox: [30, 30, 40, 40], labelPoint: [50, 50], holes: 0, parent: "r0", neighbors: ["r0"], z: 1, small: false },
  ],
  geometry: {
    r0: "M10 10L90 10L90 90L10 90Z",
    r1: "M70 50C70 61.05 61.05 70 50 70C38.95 70 30 61.05 30 50C30 38.95 38.95 30 50 30C61.05 30 70 38.95 70 50Z",
  },
  small: { count: 0, areaPct: 0 },
};

export const MOCK_VECTORIZE_COMPARISON: VectorizeComparison = {
  ssim: 1,
  regions: [
    { id: "r0", iou: 1, deltaE: 0 },
    { id: "r1", iou: 1, deltaE: 0 },
  ],
  worst: ["r0", "r1"],
};
