import { PiThinkingLevelMapper } from "@/Application/Agents/Pi/Models/PiThinkingLevelMapper";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector";
import { DOCUMENT_CHAT_MODEL_ID_SEPARATOR } from "../Config/DocumentChatModelConfig";

export class DocumentChatModelOptionsMapper
{
  static toOptions(models: readonly ResolvedChatModel[], labelFor: (effort: ReasoningEffort) => string): readonly ModelOption[]
  {
    return models.map((model) => ({
      id: `${model.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${model.modelId}`,
      name: DocumentChatModelOptionsMapper.compactName(model.displayName),
      description: model.profileName,
      keywords: [model.modelId, model.profileId],
      ...DocumentChatModelOptionsMapper.efforts(model, labelFor),
    }));
  }

  private static compactName(displayName: string): string
  {
    const separators = displayName.match(/[/\\]/g);

    if (separators === null || separators.length <= 2) {
      return displayName;
    }

    const basename = displayName.split(/[/\\]/).pop() ?? "";

    return basename.length === 0 ? displayName : basename;
  }

  private static efforts(model: ResolvedChatModel, labelFor: (effort: ReasoningEffort) => string): Pick<ModelOption, "efforts">
  {
    const levels = model.thinkingLevels ?? [];

    if (levels.length <= 1 && levels[0] === "off") {
      return {};
    }

    const efforts = levels.map((level) => {
      const effort = PiThinkingLevelMapper.toReasoningEffort(level);

      return { id: effort, name: labelFor(effort) };
    });

    return efforts.length === 0 ? {} : { efforts };
  }
}
