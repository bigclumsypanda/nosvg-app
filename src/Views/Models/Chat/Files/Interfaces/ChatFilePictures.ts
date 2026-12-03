import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export interface ChatFilePictures
{
  readonly files: readonly WorkspaceFile[];
  readonly pictures: {
    get(): ReadonlyMap<string, { readonly url: string | null; readonly missing: boolean }>;
    subscribe(listener: () => void): () => void;
    request(files: readonly WorkspaceFile[]): void;
  };
}
