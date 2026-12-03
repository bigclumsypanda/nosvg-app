import type { McpServerHostPort } from "@/Application/Ports/Interfaces/McpServerHostPort";

export class McpServerInstructionsSync
{
  private readonly host: Pick<McpServerHostPort, "setMcpServerInstructions">;
  private sent: string | null = null;

  constructor(host: Pick<McpServerHostPort, "setMcpServerInstructions">)
  {
    this.host = host;
  }

  started(instructions: string): void
  {
    this.sent = instructions;
  }

  async refresh(running: boolean, instructions: string): Promise<void>
  {
    if (!running || instructions === this.sent) {
      return;
    }

    try {
      await this.host.setMcpServerInstructions(instructions);
      this.sent = instructions;
    } catch (error) {
      console.warn("[nosvg] MCP server instructions update failed", error);
    }
  }
}
