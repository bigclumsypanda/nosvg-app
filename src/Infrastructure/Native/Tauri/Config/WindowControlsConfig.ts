import type { WindowResizeDirection } from "@/Application/Ports/Interfaces/WindowResizeDirection";

import type { TauriResizeDirection } from "../Interfaces/TauriResizeDirection";

export const RESIZE_DIRECTIONS: Record<WindowResizeDirection, TauriResizeDirection> = {
  north: "North",
  south: "South",
  east: "East",
  west: "West",
  "north-east": "NorthEast",
  "north-west": "NorthWest",
  "south-east": "SouthEast",
  "south-west": "SouthWest",
};

export const FULLSCREEN_SETTLE_TIMEOUT_MS = 2000;

export const FULLSCREEN_SETTLE_POLL_MS = 50;
