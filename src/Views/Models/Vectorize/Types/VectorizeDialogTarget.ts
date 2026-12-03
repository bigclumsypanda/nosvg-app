import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export type VectorizeDialogTarget = { readonly kind: "file"; readonly file: WorkspaceFile } | { readonly kind: "layer"; readonly frameId: string; readonly layerId: string; readonly name: string };
