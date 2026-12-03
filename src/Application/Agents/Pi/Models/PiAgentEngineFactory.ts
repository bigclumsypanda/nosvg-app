import { Agent } from "@earendil-works/pi-agent-core";
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { UserMessage } from "@earendil-works/pi-ai";

import type { PiAgentEngine } from "../Interfaces/PiAgentEngine";
import type { PiAgentEngineDependencies } from "../Interfaces/PiAgentEngineDependencies";
import type { PiAgentRunEvent } from "../Interfaces/PiAgentRunEvent";
import type { PiAgentRunRequest } from "../Interfaces/PiAgentRunRequest";
import type { PiTurnReplayContext } from "../Interfaces/PiTurnReplayContext";
import { PiAgentErrorMapper } from "./PiAgentErrorMapper";
import { PiAgentEventMapper } from "./PiAgentEventMapper";
import { PiHistoryMapper } from "./PiHistoryMapper";
import { PiImageMapper } from "./PiImageMapper";
import { PiRunEventQueue } from "./PiRunEventQueue";
import { PiRunTracker } from "./PiRunTracker";
import { PiToolPolicy } from "./PiToolPolicy";
import { PiTurnReplay } from "./PiTurnReplay";

export class PiAgentEngineFactory
{
  static create(dependencies: PiAgentEngineDependencies): PiAgentEngine
  {
    const now = dependencies.now ?? Date.now;
    const defaultMaxSteps = dependencies.maxSteps;
    const allowedToolNames = dependencies.allowedToolNames;

    return {
      async *run(request: PiAgentRunRequest): AsyncGenerator<PiAgentRunEvent>
      {
        const maxSteps = PiRunTracker.clampStepLimit(request.maxSteps ?? defaultMaxSteps);

        if (request.abortSignal?.aborted === true) {
          yield { type: "cancelled", text: "", steps: 0, toolCalls: 0 };

          return;
        }

        const tracker = new PiRunTracker(maxSteps);
        const queue = new PiRunEventQueue();
        let agent: Agent | null = null;

        agent = new Agent({
          initialState: {
            systemPrompt: request.systemPrompt,
            model: request.model,
            thinkingLevel: request.thinkingLevel,
            tools: [...request.tools],
            messages: [...(request.system === undefined ? [] : [request.system.leading]), ...PiHistoryMapper.toMessages(request.history, request.model, now)],
          },
          streamFn: dependencies.streamFn,
          toolExecution: "parallel",
          ...(request.thinkingBudgets === undefined ? {} : { thinkingBudgets: request.thinkingBudgets }),
          finishTurn: (turn) => {
            const shouldStop = tracker.shouldStopAfterTurn(turn);

            if (!shouldStop && agent !== null) {
              for (const message of tracker.takeFinalResponseFollowUp(now, turn)) {
                agent.followUp(message);
              }
            }

            return shouldStop ? { action: "end" } : undefined;
          },
          afterToolCall: (context) => tracker.failureGuard.hint(context),
          ...(allowedToolNames === undefined ? {} : { beforeToolCall: PiToolPolicy.createBeforeToolCall(allowedToolNames) }),
          ...(request.sessionId === undefined ? {} : { sessionId: request.sessionId }),
        });

        const unsubscribe = agent.subscribe((event) => {
          const replay = event.type === "agent_end" ? PiTurnReplay.of(event.messages, PiAgentEngineFactory.replayContext(request)) : null;

          if (replay !== null) {
            queue.push({ type: "replay", replay });
          }

          for (const mapped of PiAgentEventMapper.map(event, tracker, request.abortSignal?.aborted === true)) {
            queue.push(mapped);
          }

          if (event.type === "agent_end") {
            queue.close();
          }
        });

        const onAbort = (): void => {
          agent.abort();
        };

        request.abortSignal?.addEventListener("abort", onAbort, { once: true });

        const settlement = agent
          .prompt(PiAgentEngineFactory.promptMessages(request, now))
          .catch((error: unknown) => {
            queue.push(PiAgentErrorMapper.toErrorEvent(error));
            queue.close();
          });

        try {
          for await (const event of queue) {
            yield event;
          }
        } finally {
          request.abortSignal?.removeEventListener("abort", onAbort);
          unsubscribe();
          await settlement;
        }
      },
    };
  }

  private static promptMessages(request: PiAgentRunRequest, now: () => number): AgentMessage[]
  {
    const content: UserMessage["content"] = [{ type: "text", text: request.prompt }, ...PiImageMapper.toImageContent(request.images)];
    const prompt: UserMessage = { role: "user", content, timestamp: now() };
    const update = request.system?.update ?? null;

    return update === null ? [prompt] : [update, prompt];
  }

  private static replayContext(request: PiAgentRunRequest): PiTurnReplayContext
  {
    return { leading: request.system?.opens === true ? request.system.leading : null, droppedTurns: request.droppedTurns ?? 0 };
  }
}
