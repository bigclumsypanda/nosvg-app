import type { HomeIndexSnapshot } from "../Interfaces/HomeIndexSnapshot";

export const EMPTY_HOME_INDEX_SNAPSHOT: HomeIndexSnapshot = {
  loading: false,
  indexAvailable: true,
  detail: null,
  recents: [],
  unavailableRecents: [],
};
