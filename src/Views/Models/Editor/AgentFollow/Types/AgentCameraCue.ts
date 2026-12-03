import type { AgentCameraTarget } from "../Interfaces/AgentCameraTarget";

export type AgentCameraCue = { readonly kind: "camera"; readonly targets: readonly AgentCameraTarget[]; readonly animated: boolean };
