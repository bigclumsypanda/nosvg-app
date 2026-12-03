import type { Repositories } from "../Interfaces/Repositories";
import type { RepositoriesConfig } from "../Interfaces/RepositoriesConfig";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { AgentLibraryRepository } from "./AgentLibraryRepository";
import { ChatAttachmentSourceRepository } from "./ChatAttachmentSourceRepository";
import { ChatRepository } from "./ChatRepository";
import { DocumentRepository } from "./DocumentRepository";
import { PreferenceRepository } from "./PreferenceRepository";
import { ProviderRepository } from "./ProviderRepository";
import { RecentRepository } from "./RecentRepository";
import { SchemaRepository } from "./SchemaRepository";
import { ThumbnailRepository } from "./ThumbnailRepository";

export class RepositoriesFactory
{
  static create(config: RepositoriesConfig): Repositories
  {
    const context: RepositoryContext = {
      port: config.port,
      assertUsable: config.guards.assertUsable,
      assertWritable: config.guards.assertWritable,
      onChanged: config.onChanged ?? (() => undefined),
    };

    return {
      documents: new DocumentRepository(context),
      recents: new RecentRepository(context),
      thumbnails: new ThumbnailRepository(context),
      preferences: new PreferenceRepository(context),
      chat: new ChatRepository(context),
      chatAttachmentSources: new ChatAttachmentSourceRepository(context),
      providers: new ProviderRepository(context),
      agentLibrary: new AgentLibraryRepository(context),
      schema: new SchemaRepository(context),
    };
  }
}
