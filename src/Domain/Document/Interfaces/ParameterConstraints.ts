export interface ParameterConstraints
{
  min?: number;
  max?: number;
  step?: number;
  options?: readonly string[];
  clamp?: boolean;
}
