import type { PiAuthSessionSnapshot } from "../Interfaces/PiAuthSessionSnapshot";

export const IDLE: PiAuthSessionSnapshot = { status: "idle", events: [], prompt: null, outcome: null };
