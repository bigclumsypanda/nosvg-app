import type { ChatModelAdapter, ChatModelRunResult } from "@assistant-ui/react";

import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { ProviderErrorNormalizer } from "@/Application/Security/ProviderError/ProviderErrorNormalizer";
import type { DocumentChatRunIdentity } from "../Interfaces/DocumentChatRunIdentity";
import type { ScopedChatModelAdapterOptions } from "../Interfaces/ScopedChatModelAdapterOptions";
import { DocumentChatMetadataReader } from "./DocumentChatMetadataReader";
import { DocumentChatModelSelectionReader } from "./DocumentChatModelSelectionReader";
import { DocumentChatRunAccumulator } from "./DocumentChatRunAccumulator";
import { DocumentChatThreadInput } from "./DocumentChatThreadInput";
import { DocumentChatTranscriptMapper } from "./DocumentChatTranscriptMapper";

export function createScopedChatModelAdapter(options: ScopedChatModelAdapterOptions): ChatModelAdapter
{
  return {
    async *run({ messages, abortSignal, context, unstable_threadId }): AsyncGenerator<ChatModelRunResult>
    {
      const lastUser = [...messages].reverse().find((message) => message.role === "user");

      if (lastUser === undefined || lastUser.role !== "user") {
        return;
      }

      const selection = DocumentChatModelSelectionReader.fromContext(context);

      const identity: DocumentChatRunIdentity = {
        documentId: options.scope.packId,
        chatId: unstable_threadId ?? await options.resolveThreadId(),
        profileId: selection?.profileId ?? null,
        modelId: selection?.modelId ?? null,
      };

      const accumulator = new DocumentChatRunAccumulator(identity);

      if (selection === null) {
        yield accumulator.fail(ProviderErrorNormalizer.normalize(new Error("no model is selected; choose a model before sending a message"), {
          operation: "generate",
        }));

        return;
      }

      const prompt = DocumentChatThreadInput.userText(lastUser);
      const images = DocumentChatThreadInput.userImages(lastUser);
      const history: ChatMessage[] = [];

      for (const message of messages.slice(0, messages.lastIndexOf(lastUser))) {
        if (message.role === "user") {
          history.push(DocumentChatTranscriptMapper.toPersistedUser(message));
          continue;
        }

        if (message.role === "assistant") {
          history.push(DocumentChatTranscriptMapper.toPersistedAssistant(message, identity));
        }
      }

      let pending: NoSvgAgentEvent[] = [];
      let notify: (() => void) | null = null;
      let finished = false;
      let failure: unknown = null;
      let result: NoSvgAgentRunResult | null = null;

      const wake = (): void => {
        const resolve = notify;
        notify = null;
        resolve?.();
      };

      const runPromise = options.runner.runTurn({
        chatId: identity.chatId,
        prompt,
        profileId: selection.profileId,
        modelId: selection.modelId,
        reasoningEffort: selection.reasoningEffort,
        images,
        attachments: DocumentChatMetadataReader.userAttachments(lastUser),
        history,
        signal: abortSignal,
        onEvent: (event) => {
          pending.push(event);
          wake();
        },
      }).then((outcome) => {
        result = outcome.result;
      }).catch((error: unknown) => {
        failure = error;
      }).finally(() => {
        finished = true;
        wake();
      });

      while (!finished || pending.length > 0) {
        if (pending.length === 0) {
          await new Promise<void>((resolve) => {
            notify = resolve;
          });

          continue;
        }

        const batch = pending;
        pending = [];

        yield accumulator.applyAll(batch);
      }

      await runPromise;

      if (failure !== null) {
        yield accumulator.fail(ProviderErrorNormalizer.normalize(failure, {
          operation: "generate",
          profileId: selection.profileId,
          modelId: selection.modelId,
        }));

        return;
      }

      if (result !== null) {
        yield accumulator.finish(result);
      }
    },
  };
}
