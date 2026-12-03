import { MCP_RECONNECT } from "../Config/McpConfig";
import type { McpClientPort } from "../Interfaces/McpClientPort";
import type { McpRecoveryHost } from "../Interfaces/McpRecoveryHost";
import type { McpServerRuntime } from "./McpServerRuntime";

export class McpServerRecovery
{
  private readonly host: McpRecoveryHost;
  private readonly timers = new Map<McpServerRuntime, ReturnType<typeof setTimeout>>();
  private readonly attempts = new Map<McpServerRuntime, Promise<void>>();
  private readonly streaks = new Map<string, number>();
  private readonly retrying = new WeakSet<McpServerRuntime>();

  constructor(host: McpRecoveryHost)
  {
    this.host = host;
  }

  sync(runtimes: readonly McpServerRuntime[]): void
  {
    for (const [runtime, timer] of this.timers) {
      if (!runtimes.includes(runtime) || runtime.status !== "reconnecting") {
        clearTimeout(timer);
        this.timers.delete(runtime);
        runtime.nextAttemptAt = null;
      }
    }

    for (const serverId of this.streaks.keys()) {
      if (!runtimes.some((runtime) => runtime.config.id === serverId)) {
        this.streaks.delete(serverId);
      }
    }

    for (const runtime of runtimes) {
      if (runtime.status === "reconnecting" && !this.timers.has(runtime) && !this.attempts.has(runtime)) {
        this.schedule(runtime);
      }
    }
  }

  attempt(runtime: McpServerRuntime, interactive: boolean): Promise<void>
  {
    const running = this.attempts.get(runtime);

    if (running !== undefined) {
      return running;
    }

    const timer = this.timers.get(runtime);

    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(runtime);
    }

    runtime.nextAttemptAt = null;

    const attempt = this.host.renew(runtime, interactive).then(() => undefined, () => undefined).finally(() => {
      this.attempts.delete(runtime);
      this.host.changed();
    });

    this.attempts.set(runtime, attempt);

    return attempt;
  }

  async recover(): Promise<void>
  {
    const attempts = this.host.runtimes().filter((runtime) => runtime.status === "reconnecting").map((runtime) => this.attempt(runtime, false));

    if (attempts.length === 0) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const deadline = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, MCP_RECONNECT.turnWaitMs);
    });

    await Promise.race([Promise.all(attempts), deadline]);
    clearTimeout(timer);
  }

  async client(serverId: string): Promise<McpClientPort>
  {
    const before = this.find(serverId);

    if (before?.status === "reconnecting") {
      await this.attempt(before, false);
    }

    const runtime = this.find(serverId);

    if (runtime?.status === "connected" && runtime.client !== null) {
      return runtime.client;
    }

    const reason = runtime?.message === null || runtime?.message === undefined ? "" : ` (${runtime.message})`;
    const retry = runtime?.status === "reconnecting" ? " NoSVG keeps reconnecting on its own; try the call again later." : "";

    throw new Error(`${runtime?.config.displayName ?? "This MCP server"} cannot be reached right now${reason}.${retry}`);
  }

  private find(serverId: string): McpServerRuntime | undefined
  {
    return this.host.runtimes().find((runtime) => runtime.config.id === serverId);
  }

  private schedule(runtime: McpServerRuntime): void
  {
    const serverId = runtime.config.id;

    if (!this.retrying.has(runtime)) {
      this.retrying.add(runtime);

      if (runtime.connectedAt !== null && Date.now() - runtime.connectedAt >= MCP_RECONNECT.stableAfterMs) {
        this.streaks.delete(serverId);
      }
    }

    const streak = this.streaks.get(serverId) ?? 0;
    const delay = Math.min(MCP_RECONNECT.initialDelayMs * MCP_RECONNECT.growFactor ** streak, MCP_RECONNECT.maxDelayMs);

    this.streaks.set(serverId, streak + 1);
    runtime.nextAttemptAt = Date.now() + delay;

    this.timers.set(
      runtime,
      setTimeout(() => {
        this.timers.delete(runtime);
        void this.attempt(runtime, false);
      }, delay),
    );
  }
}
