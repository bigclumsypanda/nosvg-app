import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const appLifecycleMockMethods = {
  getAppMetadata(this: MockNativeBridge): Promise<AppMetadata>
  {
    this.calls.push("getAppMetadata");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.metadata);
  },

  getAppHealth(this: MockNativeBridge): Promise<AppHealth>
  {
    this.calls.push("getAppHealth");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.health);
  },

  exportDiagnostics(this: MockNativeBridge, content: string, _suggestedName?: string): Promise<PickedPath | null>
  {
    this.calls.push("exportDiagnostics");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.exportedDiagnostics = content;

    return Promise.resolve(this.nextDiagnosticsPick);
  },

  listenForExternalOpens(this: MockNativeBridge, listener: ExternalOpenListener): Promise<() => void>
  {
    this.externalOpenListeners.add(listener);
    const pending = this.pendingExternalOpenEvents.splice(0);

    for (const event of pending) {
      listener(event);
    }

    return Promise.resolve(() => this.externalOpenListeners.delete(listener));
  },

  emitExternalOpen(this: MockNativeBridge, args: readonly string[], cwd = "/mock"): void
  {
    const event: ExternalOpenEvent = { args: [...args], cwd };

    if (this.externalOpenListeners.size === 0) {
      this.pendingExternalOpenEvents.push(event);

      return;
    }

    for (const listener of [...this.externalOpenListeners]) {
      listener(event);
    }
  },
};
