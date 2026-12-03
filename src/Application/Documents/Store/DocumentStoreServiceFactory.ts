import type { DocumentFilesPort } from "@/Application/Ports/Interfaces/DocumentFilesPort";

import type { DocumentScopeConfig } from "../Interfaces/DocumentScopeConfig";
import type { DocumentStoreOptions } from "../Interfaces/DocumentStoreOptions";
import type { DocumentStoreService } from "../Interfaces/DocumentStoreService";
import { DocumentStore } from "./DocumentStore";

export class DocumentStoreServiceFactory
{
  static create(bridge: DocumentFilesPort, config: DocumentScopeConfig, options: DocumentStoreOptions = {}): DocumentStoreService
  {
    return new DocumentStore(bridge, config, options);
  }
}
