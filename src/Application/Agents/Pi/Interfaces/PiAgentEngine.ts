import type { PiAgentRunEvent } from "./PiAgentRunEvent";
import type { PiAgentRunRequest } from "./PiAgentRunRequest";

export interface PiAgentEngine
{
  run(request: PiAgentRunRequest): AsyncIterable<PiAgentRunEvent>;
}
