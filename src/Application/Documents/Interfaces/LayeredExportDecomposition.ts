import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export type LayeredRunItem = LayeredOwnedRun | LayeredChildRun;

export interface LayeredOwnedRun
{
  readonly kind: "owned";
  readonly keepPaths: readonly ChildPath[];
}

export interface LayeredChildRun
{
  readonly kind: "child";
  readonly layerId: string;
  readonly path: ChildPath;
}

export interface LayeredRunCollection
{
  readonly items: readonly LayeredRunItem[];
  readonly flattenReason: string | null;
}

export type LayeredDecomposedNode = LayeredDecomposedGroup | LayeredDecomposedRaster;

export interface LayeredDecomposedGroup
{
  readonly kind: "group";
  readonly sourceLayerId: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly children: readonly LayeredDecomposedNode[];
}

export interface LayeredDecomposedRaster
{
  readonly kind: "raster";
  readonly sourceLayerId: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly targetPath: ChildPath;
  readonly keepPaths: readonly ChildPath[] | null;
  readonly empty: boolean;
  readonly fragmentIndex: number;
  readonly neutralizePaths?: readonly ChildPath[];
}

export type LayeredRootItem = LayeredSingleRoot | LayeredFlattenedSubset;

export interface LayeredSingleRoot
{
  readonly kind: "single";
  readonly id: string;
  readonly path: ChildPath;
}

export interface LayeredFlattenedSubset
{
  readonly kind: "subset";
  readonly ancestorId: string;
  readonly ancestorPath: ChildPath;
  readonly coverPaths: readonly ChildPath[];
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly neutralizePaths: readonly ChildPath[];
}
