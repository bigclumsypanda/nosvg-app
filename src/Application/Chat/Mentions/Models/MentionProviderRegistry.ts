import type { MentionContext } from "../Interfaces/MentionContext";
import type { MentionItem } from "../Interfaces/MentionItem";
import type { MentionProvider } from "../Interfaces/MentionProvider";
import type { MentionResolution } from "../Interfaces/MentionResolution";

export class MentionProviderRegistry
{
  private readonly providers: readonly MentionProvider[];

  constructor(providers: readonly MentionProvider[])
  {
    this.providers = [...providers];
  }

  list(context: MentionContext): readonly MentionItem[]
  {
    return this.providers.flatMap((provider) => provider.list(context));
  }

  supports(type: string): boolean
  {
    return this.providers.some((provider) => provider.type === type);
  }

  resolve(type: string, id: string, context: MentionContext): MentionResolution | null
  {
    return this.providers.find((provider) => provider.type === type)?.resolve(id, context) ?? null;
  }
}
