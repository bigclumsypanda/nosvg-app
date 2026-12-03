import type { VectorizeSource } from "@/Application/Ports/Types/VectorizeSource";

import type { TraceSession } from "../Interfaces/TraceSession";

export type TraceSourceResolution = { readonly ok: true; readonly source: VectorizeSource; readonly label: string; readonly origin?: TraceSession["origin"] } | {
  readonly ok: false;
  readonly error: string;
};
