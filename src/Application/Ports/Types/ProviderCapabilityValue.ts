import type { ProviderCapabilityState } from "@/Application/Ports/Types/ProviderCapabilityState";

// Booleans/null stay accepted: databases written before the tri-state model hold them.
export type ProviderCapabilityValue = ProviderCapabilityState | boolean | null;
