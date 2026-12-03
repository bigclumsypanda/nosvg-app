import type { ParameterModel } from "../Types/ParameterModel";

export interface ParameterValueStatusProps
{
  readonly model: ParameterModel;
  readonly error: string | null;
  readonly onReset: () => void;
}
