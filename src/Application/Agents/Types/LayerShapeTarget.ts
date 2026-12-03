import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export type LayerShapeTarget = { readonly node: SvgElement; readonly path: ChildPath };
