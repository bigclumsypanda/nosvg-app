import type { EditObjectKind } from "../Types/EditObjectKind";

export interface EditObject
{
  readonly key: string;
  readonly kind: EditObjectKind;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly children: readonly EditObject[];
}
