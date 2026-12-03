import type { DocumentRecoverySink } from "@/Application/Ports/Interfaces/DocumentRecoverySink";

import type { RecoveryService } from "../Interfaces/RecoveryService";

export class DocumentRecoverySinkFactory
{
  static create(recovery: RecoveryService): DocumentRecoverySink
  {
    return {
      async onPersisted(_id, _outcome, manifest)
      {
        await recovery.retire(manifest.document.uuid);
      },
    };
  }
}
