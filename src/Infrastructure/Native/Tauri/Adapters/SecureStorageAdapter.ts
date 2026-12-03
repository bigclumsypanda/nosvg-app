import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import type { ProviderCredentialRecord } from "@/Application/Ports/Types/ProviderCredentialRecord";
import type { ProviderCredentialRecordWrite } from "@/Application/Ports/Types/ProviderCredentialRecordWrite";
import type { ProviderCredentialWriteOutcome } from "@/Application/Ports/Types/ProviderCredentialWriteOutcome";

export class SecureStorageAdapter
{
  static create(): ProviderCredentialStorePort
  {
    return {
      async getProviderCredential(profileId: string): Promise<string | null>
      {
        try {
          return await invoke<string | null>("secure.get_provider_credential", {
            request: { profileId },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async hasProviderCredential(profileId: string): Promise<boolean>
      {
        try {
          return await invoke<boolean>("secure.has_provider_credential", {
            request: { profileId },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async setProviderCredential(profileId: string, value: string): Promise<void>
      {
        try {
          await invoke<void>("secure.set_provider_credential", {
            request: { profileId, value },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async deleteProviderCredential(profileId: string): Promise<void>
      {
        try {
          await invoke<void>("secure.delete_provider_credential", {
            request: { profileId },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async readProviderCredentialRecord(profileId: string): Promise<ProviderCredentialRecord>
      {
        try {
          return await invoke<ProviderCredentialRecord>("secure.read_provider_credential_record", {
            request: { profileId },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async writeProviderCredentialRecord(input: ProviderCredentialRecordWrite): Promise<ProviderCredentialWriteOutcome>
      {
        try {
          return await invoke<ProviderCredentialWriteOutcome>("secure.write_provider_credential_record", {
            request: input,
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
