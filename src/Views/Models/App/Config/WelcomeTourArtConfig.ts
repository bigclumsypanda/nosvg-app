import { FolderOpen, Image, ScanLine, Sparkles } from "lucide-react";

import type { WelcomeTourParameterGroup } from "../Interfaces/WelcomeTourParameterGroup";
import type { WelcomeTourCarPart } from "../Types/WelcomeTourCarPart";

import { WELCOME_TOUR_ART_PALETTE } from "./WelcomeTourArtPalette";

export const WELCOME_TOUR_ART_MAX_SCALE = 1.8;

export const WELCOME_TOUR_CAR_BUILD: Readonly<Record<WelcomeTourCarPart, number>> = {
  wheels: 800,
  body: 1050,
  stripes: 1300,
  glass: 1550,
  number: 1800,
  lights: 2050,
  spoiler: 2300,
};

export const WELCOME_TOUR_CAR_GROUP = "Race Car";

export const WELCOME_TOUR_CAR_LAYERS: readonly { readonly part: WelcomeTourCarPart; readonly name: string }[] = [
  { part: "spoiler", name: "Spoiler" },
  { part: "lights", name: "Lights" },
  { part: "number", name: "Number" },
  { part: "glass", name: "Glass" },
  { part: "stripes", name: "Stripes" },
  { part: "body", name: "Body" },
  { part: "wheels", name: "Wheels" },
];

export const WELCOME_TOUR_PARAMETER_GROUPS: readonly WelcomeTourParameterGroup[] = [
  {
    layer: "Body",
    rows: [
      { name: "Body color", kind: "color", value: WELCOME_TOUR_ART_PALETTE.body },
      { name: "Roof shade", kind: "opacity", value: "14%", fill: 0.14 },
    ],
  },
  { layer: "Stripes", rows: [{ name: "Stripe color", kind: "color", value: WELCOME_TOUR_ART_PALETTE.stripe }] },
  { layer: "Wheels", rows: [{ name: "Tire width", kind: "number", value: "12", fill: 0.45 }] },
  { layer: "Glass", rows: [{ name: "Glass tint", kind: "opacity", value: "92%", fill: 0.92 }] },
  {
    layer: "Number",
    rows: [
      { name: "Race number", kind: "text", value: "07" },
      { name: "Plate shape", kind: "enum", value: "Round" },
    ],
  },
  { layer: "Spoiler", rows: [{ name: "Spoiler", kind: "boolean", value: "on" }] },
];

export const WELCOME_TOUR_READY_FRAMES = ["Race Car", "Traffic Car", "Cone"] as const;

export const WELCOME_TOUR_LIBRARY_TILES = [
  { key: "files", icon: FolderOpen, tone: "bg-chart-1/15 text-chart-1" },
  { key: "references", icon: Image, tone: "bg-chart-2/15 text-chart-2" },
  { key: "skills", icon: Sparkles, tone: "bg-chart-4/15 text-chart-4" },
  { key: "vectorize", icon: ScanLine, tone: "bg-chart-3/15 text-chart-3" },
] as const;
