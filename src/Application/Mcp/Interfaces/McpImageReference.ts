import type { McpImageEncoding } from "../Types/McpImageEncoding";
import type { McpImageOrigin } from "../Types/McpImageOrigin";

export interface McpImageReference
{
  readonly origin: McpImageOrigin;
  readonly encoding: McpImageEncoding | null;
}
