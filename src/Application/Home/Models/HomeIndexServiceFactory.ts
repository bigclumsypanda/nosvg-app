import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { RecentDocumentRecord } from "@/Application/Persistence/Interfaces/RecentDocumentRecord";
import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";

import { EMPTY_HOME_INDEX_SNAPSHOT } from "../Config/HomeIndexDefaults";
import { HOME_RECENT_LIMIT, HOME_SEARCH_LIMIT } from "../Config/HomeIndexLimits";
import type { HomeDocument } from "../Interfaces/HomeDocument";
import type { HomeIndexOptions } from "../Interfaces/HomeIndexOptions";
import type { HomeIndexService } from "../Interfaces/HomeIndexService";
import type { HomeIndexSnapshot } from "../Interfaces/HomeIndexSnapshot";
import { HomeDocumentIndexer } from "./HomeDocumentIndexer";
import { HomeDocumentMapper } from "./HomeDocumentMapper";

export class HomeIndexServiceFactory
{
  static create(persistence: DatabaseService, options: HomeIndexOptions = {}): HomeIndexService
  {
    let snapshot: HomeIndexSnapshot = EMPTY_HOME_INDEX_SNAPSHOT;
    let refreshSequence = 0;
    const listeners = new Set<() => void>();
    const indexer = new HomeDocumentIndexer(persistence);

    const publish = (): void => {
      for (const listener of [...listeners]) {
        listener();
      }
    };

    async function reconcileRows(rows: readonly RecentDocumentRecord[]): Promise<void>
    {
      const probe = options.probeDocument;

      if (probe === undefined || rows.length === 0) {
        return;
      }

      const now = new Date().toISOString();

      await Promise.all(rows.map(async (row) => {
        const exists = await probe(row.filePath).catch(() => true);

        if (!exists) {
          await persistence.documents.reconcileMissingPath(row.filePath, now);
        } else if (row.isMissing) {
          await persistence.documents.markPresent(row.documentId, now);
        }
      }));
    }

    async function reconcile(): Promise<HomeIndexSnapshot>
    {
      if (options.probeDocument !== undefined) {
        try {
          const [available, unavailable] = await Promise.all([
            persistence.recents.list(HOME_RECENT_LIMIT),
            persistence.recents.listUnavailable(HOME_RECENT_LIMIT),
          ]);

          const byDocument = new Map<string, RecentDocumentRecord>();

          for (const row of available) {
            byDocument.set(row.documentId, row);
          }

          for (const row of unavailable) {
            byDocument.set(row.documentId, row);
          }

          await reconcileRows([...byDocument.values()]);
        } catch {
        }
      }

      return refresh();
    }

    async function refresh(): Promise<HomeIndexSnapshot>
    {
      const sequence = ++refreshSequence;
      snapshot = { ...snapshot, loading: true };
      publish();

      try {
        const [recentRows, unavailableRows] = await Promise.all([
          persistence.recents.list(HOME_RECENT_LIMIT),
          persistence.recents.listUnavailable(HOME_RECENT_LIMIT),
        ]);

        const [recents, unavailableRecents] = await Promise.all([
          Promise.all(recentRows.map((recent) => HomeDocumentMapper.toRecent(persistence, recent))),
          Promise.all(unavailableRows.map((recent) => HomeDocumentMapper.toRecent(persistence, recent))),
        ]);

        const next: HomeIndexSnapshot = {
          loading: false,
          indexAvailable: true,
          detail: null,
          recents,
          unavailableRecents,
        };

        if (sequence === refreshSequence) {
          snapshot = next;
          publish();
        }

        return next;
      } catch (error) {
        const next: HomeIndexSnapshot = {
          ...snapshot,
          loading: false,
          indexAvailable: false,
          detail: HomeIndexServiceFactory.describe(error),
        };

        if (sequence === refreshSequence) {
          snapshot = next;
          publish();
        }

        return next;
      }
    }

    async function search(query: string): Promise<readonly HomeDocument[]>
    {
      const trimmed = query.trim();

      if (trimmed.length === 0) {
        return [];
      }

      try {
        const documents = await persistence.documents.search(trimmed, HOME_SEARCH_LIMIT);

        return Promise.all(documents.map(async (document) => {
          const [recent, thumbnail] = await Promise.all([
            persistence.recents.get(document.id),
            persistence.thumbnails.get(document.id),
          ]);

          return HomeDocumentMapper.toDocument(document, recent, thumbnail);
        }));
      } catch (error) {
        const next = { ...snapshot, indexAvailable: false, detail: HomeIndexServiceFactory.describe(error) };
        snapshot = next;
        publish();

        return [];
      }
    }

    const documentIndexSink: DocumentIndexSink = {
      onOpened: (opened) => indexer.indexOpened(opened),
      onSaved: (id, path, manifest) => indexer.indexSaved(id, path, manifest),
      onEdited: async (id, at) => persistence.recents.recordEdit(id, at),
    };

    const unsubscribePersistence = persistence.subscribe(() => {
      void refresh();
    });

    return {
      get snapshot()
      {
        return snapshot;
      },
      documentIndexSink,
      subscribe(listener)
      {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      refresh,
      reconcile,
      search,
      async removeFromRecents(documentId)
      {
        await persistence.recents.remove(documentId);
      },
      async reconcileMissingPath(filePath)
      {
        await persistence.documents.reconcileMissingPath(filePath, new Date().toISOString());
      },
      dispose()
      {
        unsubscribePersistence();
        listeners.clear();
      },
    };
  }

  private static describe(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
