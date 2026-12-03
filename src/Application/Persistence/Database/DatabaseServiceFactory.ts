import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";

import { PERSISTENCE_RECOVERY_NOTE, UNINITIALIZED_PERSISTENCE_STATE } from "../Config/PersistenceStateDefaults";
import { PersistenceError } from "../Errors/PersistenceError";
import type { DatabaseService } from "../Interfaces/DatabaseService";
import type { MigrationOutcome } from "../Interfaces/MigrationOutcome";
import type { PersistenceState } from "../Interfaces/PersistenceState";
import { MigrationRunner } from "../Migrations/MigrationRunner";
import { RepositoriesFactory } from "../Repositories/RepositoriesFactory";

export class DatabaseServiceFactory
{
  static create(bridge: DatabasePort): DatabaseService
  {
    let state: PersistenceState = UNINITIALIZED_PERSISTENCE_STATE;
    const listeners = new Set<() => void>();

    const notifyChanged = (): void => {
      for (const listener of [...listeners]) {
        listener();
      }
    };

    let initialization: Promise<PersistenceState> | undefined;

    const assertUsable = (): void => {
      if (state.kind === "unavailable") {
        throw PersistenceError.unavailable(state.detail);
      }
    };

    const assertWritable = (): void => {
      assertUsable();

      if (!state.writable) {
        throw PersistenceError.readonlyReadOnly(state.detail);
      }
    };

    const guardedPort: DatabasePort = {
      getInfo: () => bridge.getInfo(),
      load: () => bridge.load(),

      async execute(sql, params)
      {
        assertUsable();

        return bridge.execute(sql, params);
      },

      async select(sql, params)
      {
        assertUsable();

        return bridge.select(sql, params);
      },

      async runTransaction(steps)
      {
        assertUsable();

        return bridge.runTransaction(steps);
      },

      close: () => bridge.close(),
    };

    const repositories = RepositoriesFactory.create({
      port: guardedPort,
      guards: { assertUsable, assertWritable },
      onChanged: notifyChanged,
    });

    async function initialize(): Promise<PersistenceState>
    {
      try {
        await bridge.load();
      } catch (error) {
        state = {
          kind: "unavailable",
          schemaVersion: 0,
          writable: false,
          detail: `${DatabaseServiceFactory.describe(error)} ${PERSISTENCE_RECOVERY_NOTE}`,
        };

        return state;
      }

      let outcome: MigrationOutcome;

      try {
        outcome = await MigrationRunner.run(bridge);
      } catch (error) {
        state = {
          kind: "degraded",
          schemaVersion: 0,
          writable: false,
          detail: `migration failed: ${DatabaseServiceFactory.describe(error)} ${PERSISTENCE_RECOVERY_NOTE}`,
        };

        return state;
      }

      if (outcome.status === "future" || outcome.status === "failed") {
        state = {
          kind: "degraded",
          schemaVersion: outcome.schemaVersion,
          writable: false,
          detail: `${outcome.detail ?? "migration could not advance the schema."} ${PERSISTENCE_RECOVERY_NOTE}`,
        };

        return state;
      }

      state = { kind: "ready", schemaVersion: outcome.schemaVersion, writable: true };

      return state;
    }

    function init(): Promise<PersistenceState>
    {
      initialization ??= initialize();

      return initialization;
    }

    return {
      get state(): PersistenceState
      {
        return state;
      },
      init,
      async close()
      {
        try {
          await bridge.close();
        } catch (error) {
          state = { ...state, detail: `close: ${DatabaseServiceFactory.describe(error)}` };
        }
      },
      subscribe(listener)
      {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      ...repositories,
    };
  }

  private static describe(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
