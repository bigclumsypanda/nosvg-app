import type { VectorizeRegion } from "@/Application/Ports/Interfaces/VectorizeRegion";

export class TraceBackground
{
  static strip(regions: readonly VectorizeRegion[]): VectorizeRegion[]
  {
    const background = new Set(regions.filter((region) => region.background === true).map((region) => region.id));

    return regions.filter((region) => !background.has(region.id));
  }
}
