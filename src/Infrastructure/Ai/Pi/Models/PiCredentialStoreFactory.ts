import type { AuthOperationOptions, Credential, CredentialInfo, CredentialStore } from "@earendil-works/pi-ai";

import { PI_CREDENTIAL_STORE_MAX_ATTEMPTS } from "../Config/PiCredentialStoreConfig";
import type { PiCredentialStoreDependencies } from "../Interfaces/PiCredentialStoreDependencies";
import { PiCredentialCodec } from "./PiCredentialCodec";

export class PiCredentialStoreFactory
{
  static create(dependencies: PiCredentialStoreDependencies): CredentialStore
  {
    const chains = new Map<string, Promise<unknown>>();

    return {
      read: async (providerId: string, options?: AuthOperationOptions): Promise<Credential | undefined> => {
        options?.signal?.throwIfAborted();
        const record = await dependencies.port.readProviderCredentialRecord(providerId);

        return record.value === null ? undefined : PiCredentialCodec.decode(record.value);
      },

      list: async (options?: AuthOperationOptions): Promise<readonly CredentialInfo[]> => {
        options?.signal?.throwIfAborted();
        const providerIds = await dependencies.listProviderIds();
        const infos: CredentialInfo[] = [];

        for (const providerId of providerIds) {
          options?.signal?.throwIfAborted();
          const record = await dependencies.port.readProviderCredentialRecord(providerId);

          if (record.value === null) {
            continue;
          }

          infos.push({ providerId, type: PiCredentialCodec.decode(record.value).type });
        }

        return infos;
      },

      modify: (providerId: string, fn: (current: Credential | undefined) => Promise<Credential | undefined>, options?: AuthOperationOptions): Promise<Credential | undefined> => {
        return PiCredentialStoreFactory.enqueue(chains, providerId, () => PiCredentialStoreFactory.runModify(dependencies, providerId, fn, options));
      },

      delete: (providerId: string, options?: AuthOperationOptions): Promise<void> => {
        return PiCredentialStoreFactory.enqueue(chains, providerId, async () => {
          options?.signal?.throwIfAborted();

          await dependencies.port.writeProviderCredentialRecord({
            profileId: providerId,
            value: null,
            expectedRevision: null,
          });
        });
      },
    };
  }

  private static async runModify(
    dependencies: PiCredentialStoreDependencies,
    providerId: string,
    fn: (current: Credential | undefined) => Promise<Credential | undefined>,
    options: AuthOperationOptions | undefined,
  ): Promise<Credential | undefined>
  {
    for (let attempt = 0; attempt < PI_CREDENTIAL_STORE_MAX_ATTEMPTS; attempt += 1) {
      options?.signal?.throwIfAborted();
      const record = await dependencies.port.readProviderCredentialRecord(providerId);
      const current = record.value === null ? undefined : PiCredentialCodec.decode(record.value);
      const next = await fn(current);

      if (next === undefined) {
        return current;
      }

      const outcome = await dependencies.port.writeProviderCredentialRecord({
        profileId: providerId,
        value: PiCredentialCodec.encode(next),
        expectedRevision: record.revision,
      });

      if (outcome.applied) {
        return next;
      }
    }

    throw new Error(`credential modify for provider ${providerId} could not be committed`);
  }

  private static enqueue<T>(chains: Map<string, Promise<unknown>>, providerId: string, task: () => Promise<T>): Promise<T>
  {
    const previous = chains.get(providerId) ?? Promise.resolve();
    const next = previous.then(task, task);
    chains.set(providerId, next.then(() => undefined, () => undefined));

    return next;
  }
}
