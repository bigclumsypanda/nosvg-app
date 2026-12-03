import type { AgentLibraryRepository } from "./AgentLibraryRepository";
import type { ChatAttachmentSourceRepository } from "./ChatAttachmentSourceRepository";
import type { ChatRepository } from "./ChatRepository";
import type { DocumentRepository } from "./DocumentRepository";
import type { PreferenceRepository } from "./PreferenceRepository";
import type { ProviderRepository } from "./ProviderRepository";
import type { RecentRepository } from "./RecentRepository";
import type { SchemaRepository } from "./SchemaRepository";
import type { ThumbnailRepository } from "./ThumbnailRepository";

export interface Repositories
{
  readonly documents: DocumentRepository;
  readonly recents: RecentRepository;
  readonly thumbnails: ThumbnailRepository;
  readonly preferences: PreferenceRepository;
  readonly chat: ChatRepository;
  readonly chatAttachmentSources: ChatAttachmentSourceRepository;
  readonly providers: ProviderRepository;
  readonly agentLibrary: AgentLibraryRepository;
  readonly schema: SchemaRepository;
}
