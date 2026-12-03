import type { ProviderCredentialRecord } from "@/Application/Ports/Types/ProviderCredentialRecord";
import type { ProviderCredentialRecordWrite } from "@/Application/Ports/Types/ProviderCredentialRecordWrite";
import type { ProviderCredentialWriteOutcome } from "@/Application/Ports/Types/ProviderCredentialWriteOutcome";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const secureStorageMockMethods = {
  getProviderCredential(this: MockNativeBridge, profileId: string): Promise<string | null>
  {
    this.calls.push("getProviderCredential");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.providerCredentials.get(profileId) ?? null);
  },

  hasProviderCredential(this: MockNativeBridge, profileId: string): Promise<boolean>
  {
    this.calls.push("hasProviderCredential");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.providerCredentials.has(profileId));
  },

  setProviderCredential(this: MockNativeBridge, profileId: string, value: string): Promise<void>
  {
    this.calls.push("setProviderCredential");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.providerCredentials.set(profileId, value);

    return Promise.resolve();
  },

  deleteProviderCredential(this: MockNativeBridge, profileId: string): Promise<void>
  {
    this.calls.push("deleteProviderCredential");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.providerCredentials.delete(profileId);

    return Promise.resolve();
  },

  readProviderCredentialRecord(this: MockNativeBridge, profileId: string): Promise<ProviderCredentialRecord>
  {
    this.calls.push("readProviderCredentialRecord");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve({
      value: this.providerCredentials.get(profileId) ?? null,
      revision: this.providerCredentialRevisions.get(profileId) ?? 0,
    });
  },

  writeProviderCredentialRecord(this: MockNativeBridge, input: ProviderCredentialRecordWrite): Promise<ProviderCredentialWriteOutcome>
  {
    this.calls.push("writeProviderCredentialRecord");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const currentRevision = this.providerCredentialRevisions.get(input.profileId) ?? 0;

    if (input.expectedRevision !== null && input.expectedRevision !== currentRevision) {
      return Promise.resolve({ applied: false, revision: currentRevision });
    }

    if (input.value === null) {
      this.providerCredentials.delete(input.profileId);
    } else {
      this.providerCredentials.set(input.profileId, input.value);
    }

    const revision = currentRevision + 1;
    this.providerCredentialRevisions.set(input.profileId, revision);

    return Promise.resolve({ applied: true, revision });
  },
};
