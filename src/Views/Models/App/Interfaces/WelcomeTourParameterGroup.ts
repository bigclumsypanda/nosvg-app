import type { ParameterKind } from "@/Domain/Document/Types/ParameterKind";

export interface WelcomeTourParameterGroup
{
  readonly layer: string;
  readonly rows: readonly {
    readonly name: string;
    readonly kind: ParameterKind;
    readonly value: string;
    readonly fill?: number;
  }[];
}
