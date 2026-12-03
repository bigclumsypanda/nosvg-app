import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";

export type ModelsDevCatalog = ReadonlyMap<string, ReadonlyMap<string, ModelsDevModelMetadata>>;
