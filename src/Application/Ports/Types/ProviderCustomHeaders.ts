import type { ProviderCustomHeaderName } from "@/Application/Ports/Types/ProviderCustomHeaderName";

export type ProviderCustomHeaders = Readonly<Partial<Record<ProviderCustomHeaderName, string>>>;
