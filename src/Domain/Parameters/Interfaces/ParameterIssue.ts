export interface ParameterIssue
{
  readonly location: string;
  readonly code: "invalid_definition" | "invalid_value" | "invalid_binding" | "broken_binding" | "unsafe_binding";
  readonly message: string;
}
