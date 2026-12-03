export interface SvgEditorAgentConfig
{
  readonly mode: "svg-editor";
  readonly agentId: string;
  readonly instructions: string;
  readonly toolNames: readonly string[];
  readonly stepLimit: number;
}
