import type { WindowResizeGripDefinition } from "@/Views/Layouts/Shell/Interfaces/WindowResizeGripDefinition";

export const WINDOW_RESIZE_GRIP_DEFINITIONS: readonly WindowResizeGripDefinition[] = [
  { direction: "east", className: "bottom-0 right-0 top-0 w-1.5 cursor-ew-resize" },
  { direction: "west", className: "bottom-0 left-0 top-0 w-1.5 cursor-ew-resize" },
  { direction: "south", className: "bottom-0 left-0 right-0 h-1.5 cursor-ns-resize" },
  { direction: "north", className: "left-0 right-0 top-0 h-[5px] cursor-ns-resize" },
  { direction: "north-west", className: "left-0 top-0 h-3.5 w-3.5 cursor-nwse-resize" },
  { direction: "north-east", className: "right-0 top-0 h-3.5 w-3.5 cursor-nesw-resize" },
  { direction: "south-west", className: "bottom-0 left-0 h-3.5 w-3.5 cursor-nesw-resize" },
  { direction: "south-east", className: "bottom-0 right-0 h-3.5 w-3.5 cursor-nwse-resize" },
];
