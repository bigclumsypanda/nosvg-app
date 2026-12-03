import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

export type WorkItem = {
  readonly kind: "single" | "subset";
  readonly id: string;
  readonly path: ChildPath;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly coverPaths: readonly ChildPath[];
  readonly hiddenLeafPaths: readonly ChildPath[];
};
