import type { WelcomeTourSlide } from "../Interfaces/WelcomeTourSlide";

export const WELCOME_TOUR_VERSION = 1;

export const WELCOME_TOUR_SLIDES: readonly WelcomeTourSlide[] = [
  { id: "welcome", media: { kind: "art", art: "welcome" }, points: 0 },
  {
    id: "connectAi",
    media: { kind: "screenshot", image: "providers", width: 1400, height: 774, markers: [{ x: 96, y: 40.1 }, { x: 2.4, y: 58.8 }, { x: 6.1, y: 20.8 }] },
    points: 3,
  },
  {
    id: "mcp",
    media: { kind: "screenshot", image: "mcp", width: 1400, height: 774, markers: [{ x: 59.2, y: 4.2 }, { x: 84, y: 17.4 }, { x: 94.4, y: 48.7 }] },
    points: 3,
  },
  { id: "assistant", media: { kind: "art", art: "assistant" }, points: 3 },
  {
    id: "editor",
    media: { kind: "screenshot", image: "editor", width: 1600, height: 875, markers: [{ x: 7.5, y: 10.5 }, { x: 15, y: 65.3 }, { x: 62.5, y: 39.3 }, { x: 86, y: 85.6 }] },
    points: 4,
  },
  { id: "parameters", media: { kind: "art", art: "parameters" }, points: 3 },
  { id: "library", media: { kind: "art", art: "library" }, points: 3 },
  { id: "ready", media: { kind: "art", art: "ready" }, points: 3 },
];
