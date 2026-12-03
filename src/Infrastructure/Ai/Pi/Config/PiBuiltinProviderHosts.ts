import type { Provider } from "@earendil-works/pi-ai";

export interface PiBuiltinProviderHost
{
  readonly host: string;
  readonly path: string;
  readonly load: () => Promise<Provider>;
  readonly sessionHeader?: string;
  readonly modelsDevId?: string;
}

export const PI_BUILTIN_PROVIDER_HOSTS: readonly PiBuiltinProviderHost[] = [
  {
    host: "opencode.ai",
    path: "/zen/go",
    load: async () => (await import("@earendil-works/pi-ai/providers/opencode-go")).opencodeGoProvider(),
    sessionHeader: "x-opencode-session",
    modelsDevId: "opencode-go",
  },
  {
    host: "opencode.ai",
    path: "/inference/go",
    load: async () => (await import("@earendil-works/pi-ai/providers/opencode-go")).opencodeGoProvider(),
    sessionHeader: "x-opencode-session",
    modelsDevId: "opencode-go",
  },
  {
    host: "opencode.ai",
    path: "/zen",
    load: async () => (await import("@earendil-works/pi-ai/providers/opencode")).opencodeProvider(),
    sessionHeader: "x-opencode-session",
    modelsDevId: "opencode",
  },
  {
    host: "opencode.ai",
    path: "/inference",
    load: async () => (await import("@earendil-works/pi-ai/providers/opencode")).opencodeProvider(),
    sessionHeader: "x-opencode-session",
    modelsDevId: "opencode",
  },
  {
    host: "openrouter.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/openrouter")).openrouterProvider(),
    modelsDevId: "openrouter",
  },
  {
    host: "api.deepseek.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/deepseek")).deepseekProvider(),
    modelsDevId: "deepseek",
  },
  {
    host: "api.moonshot.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/moonshotai")).moonshotaiProvider(),
    modelsDevId: "moonshotai",
  },
  {
    host: "api.groq.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/groq")).groqProvider(),
  },
  {
    host: "api.mistral.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/mistral")).mistralProvider(),
  },
  {
    host: "api.x.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/xai")).xaiProvider(),
  },
  {
    host: "api.together.xyz",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/together")).togetherProvider(),
  },
  {
    host: "api.together.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/together")).togetherProvider(),
  },
  {
    host: "api.fireworks.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/fireworks")).fireworksProvider(),
    modelsDevId: "fireworks-ai",
  },
  {
    host: "api.cerebras.ai",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/cerebras")).cerebrasProvider(),
  },
  {
    host: "integrate.api.nvidia.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/nvidia")).nvidiaProvider(),
    modelsDevId: "nvidia",
  },
  {
    host: "api.openai.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/openai")).openaiProvider(),
    modelsDevId: "openai",
  },
  {
    host: "api.anthropic.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/anthropic")).anthropicProvider(),
    modelsDevId: "anthropic",
  },
  {
    host: "generativelanguage.googleapis.com",
    path: "/",
    load: async () => (await import("@earendil-works/pi-ai/providers/google")).googleProvider(),
    modelsDevId: "google",
  },
];

export const PI_MODELS_DEV_PROVIDER_IDS: readonly string[] = [
  ...new Set(PI_BUILTIN_PROVIDER_HOSTS.flatMap((host) => host.modelsDevId === undefined ? [] : [host.modelsDevId])),
];
