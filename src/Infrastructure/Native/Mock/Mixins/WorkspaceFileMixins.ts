import type { PickedWorkspaceFiles } from "@/Application/Ports/Interfaces/PickedWorkspaceFiles";
import type { StoredWorkspaceFile } from "@/Application/Ports/Interfaces/StoredWorkspaceFile";
import type { WorkspaceFilePort } from "@/Application/Ports/Interfaces/WorkspaceFilePort";
import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const workspaceFileMockMethods: ThisType<MockNativeBridge> & WorkspaceFilePort = {
  pickWorkspaceFiles(this: MockNativeBridge): Promise<PickedWorkspaceFiles | null>
  {
    this.calls.push("pickWorkspaceFiles");

    return Promise.resolve(null);
  },

  importDroppedWorkspaceFiles(this: MockNativeBridge, paths: readonly string[]): Promise<PickedWorkspaceFiles>
  {
    this.calls.push("importDroppedWorkspaceFiles");

    return Promise.resolve({ files: [], rejected: paths.map((path) => `${path}: dropped paths are read only by the desktop app`) });
  },

  async importWorkspaceFile(this: MockNativeBridge, name: string, bytes: Uint8Array): Promise<StoredWorkspaceFile>
  {
    this.calls.push("importWorkspaceFile");

    const type = WorkspaceFiles.typeOfName(name);

    if (type === undefined || bytes.length === 0 || bytes.length > WORKSPACE_FILE_LIMITS.maxFileBytes) {
      throw new Error(`${name}: this file cannot be added`);
    }

    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const sha256 = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");

    this.workspaceFiles.set(sha256, bytes.slice());

    return { name, mediaType: type.mediaType, size: bytes.length, sha256 };
  },

  readWorkspaceFile(this: MockNativeBridge, sha256: string): Promise<Uint8Array>
  {
    const bytes = this.workspaceFiles.get(sha256);

    if (bytes === undefined) {
      return Promise.reject(new Error(`file ${sha256} is not on this computer`));
    }

    return Promise.resolve(bytes.slice());
  },

  exportWorkspaceFile(this: MockNativeBridge): Promise<boolean>
  {
    this.calls.push("exportWorkspaceFile");

    return Promise.resolve(false);
  },
};
