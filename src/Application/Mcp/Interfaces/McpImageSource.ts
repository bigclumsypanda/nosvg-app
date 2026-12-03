import type { McpImageOrigin } from "../Types/McpImageOrigin";
import type { McpImage } from "./McpImage";

export interface McpImageSource
{
  image(origin: McpImageOrigin): Promise<McpImage>;
}
