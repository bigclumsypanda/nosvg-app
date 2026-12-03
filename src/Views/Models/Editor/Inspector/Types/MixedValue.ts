import { MIXED_VALUE } from "../Config/MixedValue";

export type MixedValue<T> = T | typeof MIXED_VALUE;
