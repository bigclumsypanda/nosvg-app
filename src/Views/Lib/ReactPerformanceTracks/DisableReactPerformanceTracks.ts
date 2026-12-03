import { ReactPerformanceTracks } from "./ReactPerformanceTracks";

if (import.meta.env.DEV) {
  ReactPerformanceTracks.disable(console);
}
