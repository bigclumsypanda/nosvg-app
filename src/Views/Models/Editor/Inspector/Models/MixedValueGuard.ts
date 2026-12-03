import { MIXED_VALUE } from "../Config/MixedValue";
import type { MixedValue } from "../Types/MixedValue";

export class MixedValueGuard
{
  static is<T>(value: MixedValue<T>): value is typeof MIXED_VALUE
  {
    return value === MIXED_VALUE;
  }
}
