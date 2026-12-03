import type { SystemMessage } from "@earendil-works/pi-ai";

import { AGENT_INQUIRY_HEADING, ASK_QUESTION_GUIDANCE, OFFER_OPTIONS_GUIDANCE } from "@/Application/Agents/Config/AgentInquiryInstructions";
import { CHAT_ATTACHMENT_INSTRUCTIONS, PACK_SCOPE_INSTRUCTIONS, PROJECT_FILE_INSTRUCTIONS, PROJECT_REFERENCE_INSTRUCTIONS } from "@/Application/Agents/Config/AgentInstructions";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { AgentTurnReplay } from "@/Application/Agents/Interfaces/AgentTurnReplay";
import type { SvgEditorAgentConfig } from "@/Application/Agents/Interfaces/SvgEditorAgentConfig";
import type { PiConversationSystemInput } from "@/Application/Agents/Pi/Interfaces/PiConversationSystemInput";
import { PiReplayThinking } from "@/Application/Agents/Pi/Models/PiReplayThinking";
import type { PiHistoryMessage } from "@/Application/Agents/Pi/Types/PiHistoryMessage";
import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";
import type { ChatMessage } from "@/Application/Chat/Types/ChatMessage";
import { PI_SYSTEM_SECTIONS } from "../Config/PiSystemSectionsConfig";
import { AssistantTurnRecord } from "./AssistantTurnRecord";
import { ChatAttachmentPromptNotes } from "./ChatAttachmentPromptNotes";
import type { ProjectPromptOptions } from "./Interfaces/ProjectPromptOptions";
import type { SystemPromptOptions } from "./Interfaces/SystemPromptOptions";
import { PiTurnReplaySelection } from "./PiTurnReplaySelection";

// Providers cache by prefix and sign reasoning over what precedes it: keep the conversation append-only.
export class PiPromptBuilder
{
  static systemPrompt(config: SvgEditorAgentConfig, resources: AgentProjectResources | null, options: SystemPromptOptions): string
  {
    return Object.values(PiPromptBuilder.systemSections(config, resources, options)).join("\n\n");
  }

  static systemSections(config: SvgEditorAgentConfig, resources: AgentProjectResources | null, options: SystemPromptOptions): Record<string, string>
  {
    const projectOptions = { advertiseReferences: options.advertiseReferences ?? false, experimentInstructions: options.experimentInstructions ?? [] };

    return {
      [PI_SYSTEM_SECTIONS.instructions]: config.instructions,
      ...(options.scoped ? { [PI_SYSTEM_SECTIONS.packScope]: PACK_SCOPE_INSTRUCTIONS } : {}),
      ...(options.projectFiles === true ? { [PI_SYSTEM_SECTIONS.projectFiles]: PROJECT_FILE_INSTRUCTIONS } : {}),
      ...(options.chatAttachments === true ? { [PI_SYSTEM_SECTIONS.chatAttachments]: CHAT_ATTACHMENT_INSTRUCTIONS } : {}),
      ...PiPromptBuilder.namedProjectSections(resources, projectOptions),
      ...(options.inquiries === true ? { [PI_SYSTEM_SECTIONS.inquiry]: [AGENT_INQUIRY_HEADING, ASK_QUESTION_GUIDANCE, OFFER_OPTIONS_GUIDANCE].join("\n") } : {}),
    };
  }

  static projectSections(resources: AgentProjectResources | null, options: ProjectPromptOptions): string[]
  {
    return Object.values(PiPromptBuilder.namedProjectSections(resources, options));
  }

  static conversationSystem(messages: readonly ChatMessage[]): PiConversationSystemInput["stored"]
  {
    let leading: SystemMessage | null = null;
    const updates: SystemMessage[] = [];

    for (const message of messages) {
      const replay = message.role === "assistant" ? message.replay : null;

      if (replay === null || replay === undefined) {
        continue;
      }

      leading ??= (replay.leading as SystemMessage | undefined) ?? null;

      if (leading !== null) {
        updates.push(...PiPromptBuilder.systemUpdates(replay) as unknown as SystemMessage[]);
      }
    }

    return { leading, updates };
  }

  static history(messages: readonly ChatMessage[], replayed: ReadonlySet<string> = new Set()): readonly PiHistoryMessage[]
  {
    const history: PiHistoryMessage[] = [];
    const stale = PiPromptBuilder.staleReasoning(messages, replayed);

    for (const [index, message] of messages.entries()) {
      const next = messages[index + 1];
      const nextReplay = next?.role === "assistant" ? next.replay ?? null : null;

      if (message.role === "user" && next !== undefined && nextReplay !== null && replayed.has(next.id)) {
        history.push({ role: "turn", replay: stale.has(next.id) ? PiReplayThinking.without(nextReplay) : nextReplay });

        continue;
      }

      if (message.role === "assistant" && replayed.has(message.id)) {
        continue;
      }

      if (message.role === "user") {
        history.push(...PiPromptBuilder.systemUpdates(nextReplay).map((update) => ({ role: "system" as const, message: update })));
      }

      const text = PiPromptBuilder.historyText(message);

      if (text.length > 0) {
        history.push({ role: message.role, text });
      }
    }

    return history;
  }

  private static namedProjectSections(resources: AgentProjectResources | null, options: ProjectPromptOptions): Record<string, string>
  {
    const sections: Record<string, string> = {};
    const instructions = resources?.instructions.trim() ?? "";

    if (instructions.length > 0) {
      sections[PI_SYSTEM_SECTIONS.project] = `# Project instructions\n${instructions}`;
    }

    const skills = resources?.skills ?? [];

    if (skills.length > 0) {
      const catalog = skills.map((skill) => `- ${skill.name}: ${skill.description}`).join("\n");

      sections[PI_SYSTEM_SECTIONS.skills] = `# Skills\nCall load_skill to read one when it is relevant:\n${catalog}`;
    }

    if (options.advertiseReferences && resources?.references != null) {
      sections[PI_SYSTEM_SECTIONS.references] = PROJECT_REFERENCE_INSTRUCTIONS;
    }

    const experiments = options.experimentInstructions ?? [];

    if (experiments.length > 0) {
      sections[PI_SYSTEM_SECTIONS.experiments] = experiments.join("\n\n");
    }

    return sections;
  }

  private static historyText(message: ChatMessage): string
  {
    if (message.role === "user") {
      const documents = ChatAttachmentPromptNotes.documents(message.text, message.attachments);

      return [ChatAttachmentPromptNotes.compose(message.text, message.attachments), ...documents].filter((part) => part.length > 0).join("\n\n");
    }

    const text = MentionDirectiveCodec.toPlainText(message.text).trim();

    const record = AssistantTurnRecord.describe(message);

    return [text, record ?? ""].filter((part) => part.length > 0).join("\n\n");
  }

  private static staleReasoning(messages: readonly ChatMessage[], replayed: ReadonlySet<string>): ReadonlySet<string>
  {
    const dropped = PiTurnReplaySelection.dropped(messages, replayed);
    const kept: string[] = [];
    let staleUpTo = -1;

    for (const message of messages) {
      if (message.role !== "assistant" || message.replay === null || message.replay === undefined || !replayed.has(message.id)) {
        continue;
      }

      kept.push(message.id);

      if (!PiReplayThinking.holds(message.replay, dropped)) {
        staleUpTo = kept.length - 1;
      }
    }

    return new Set(kept.slice(0, staleUpTo + 1));
  }

  private static systemUpdates(replay: AgentTurnReplay | null): readonly Readonly<Record<string, unknown>>[]
  {
    return replay?.messages.filter((message) => message["role"] === "system") ?? [];
  }
}
