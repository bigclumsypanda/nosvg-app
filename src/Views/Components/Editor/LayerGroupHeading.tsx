import { Layers } from "lucide-react";

import type { LayerGroupHeadingProps } from "@/Views/Models/Editor/Inspector/Interfaces/LayerGroupHeadingProps";

export function LayerGroupHeading({ name, count }: LayerGroupHeadingProps)
{
  return (
    <h4 className="flex h-7 min-w-0 items-center gap-1.5 px-1.5 text-xs font-medium text-foreground" title={name}>
      <Layers aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 truncate">{name}</span>
      <span className="ml-auto shrink-0 rounded-md bg-muted px-1.5 text-[11px] font-normal text-muted-foreground tabular-nums">{count}</span>
    </h4>
  );
}
