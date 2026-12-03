import { SecurityError } from "@/Application/Errors/SecurityError";
import type { AppDataReadResult } from "@/Application/Ports/Interfaces/AppDataReadResult";
import type { AppDataWriteResult } from "@/Application/Ports/Interfaces/AppDataWriteResult";
import { PathPolicy } from "@/Application/Security/Paths/PathPolicy";
import { MockDocumentStore } from "../Models/MockDocumentStore";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const appDataMockMethods = {
  readTextFile(this: MockNativeBridge, relativePath: string): Promise<AppDataReadResult>
  {
    this.calls.push("readTextFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const appDataDir = this.scopes.appDataDir ?? "/mock/app-data";
      const resolved = PathPolicy.authorizeAppDataRelativePath(relativePath, appDataDir, "appdata.read");
      const content = this.files[resolved];

      if (content === undefined) {
        return Promise.reject(SecurityError.pathOutsideScope("Mock native: no app-data file exists at the authorized path.", "appdata.read_file", relativePath));
      }

      return Promise.resolve({ path: resolved, content, sizeBytes: MockDocumentStore.byteLength(content) });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },

  writeTextFile(this: MockNativeBridge, relativePath: string, content: string): Promise<AppDataWriteResult>
  {
    this.calls.push("writeTextFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    try {
      const appDataDir = this.scopes.appDataDir ?? "/mock/app-data";
      const resolved = PathPolicy.authorizeAppDataRelativePath(relativePath, appDataDir, "appdata.write");
      this.files = { ...this.files, [resolved]: content };

      return Promise.resolve({ path: resolved, sizeBytes: MockDocumentStore.byteLength(content) });
    } catch (error) {
      return MockDocumentStore.rejectWith(error);
    }
  },
};
