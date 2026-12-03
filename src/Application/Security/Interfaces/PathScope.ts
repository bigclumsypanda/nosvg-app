import type { PathScopeKind } from "../Types/PathScopeKind";

export interface PathScope
{
  readonly kind: PathScopeKind;
  readonly root: string;
}
