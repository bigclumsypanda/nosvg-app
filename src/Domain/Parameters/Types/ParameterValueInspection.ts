export type ParameterValueInspection = { readonly status: "valid"; readonly value: unknown } | { readonly status: "mixed"; readonly values: readonly unknown[] } | {
  readonly status: "invalid";
  readonly message: string;
};
