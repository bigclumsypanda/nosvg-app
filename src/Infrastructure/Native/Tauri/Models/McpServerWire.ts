import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";
import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";

export class McpServerWire
{
  static toRequest(payload: unknown): McpServerHostRequest | null
  {
    if (!McpServerWire.isRecord(payload) || typeof payload["requestId"] !== "string") {
      return null;
    }

    const requestId = payload["requestId"];

    if (payload["kind"] === "listTools") {
      return { kind: "listTools", requestId };
    }

    if (payload["kind"] === "cancelCall" || payload["kind"] === "listResourceTemplates") {
      return { kind: payload["kind"], requestId };
    }

    if (payload["kind"] === "listResources") {
      const cursor = payload["cursor"];

      return { kind: "listResources", requestId, ...(typeof cursor === "string" ? { cursor } : {}) };
    }

    if (payload["kind"] === "readResource") {
      return typeof payload["uri"] === "string" ? { kind: "readResource", requestId, uri: payload["uri"] } : null;
    }

    if (payload["kind"] !== "callTool" || typeof payload["name"] !== "string") {
      return null;
    }

    const clientName = payload["clientName"];

    return {
      kind: "callTool",
      requestId,
      name: payload["name"],
      arguments: payload["arguments"],
      ...(typeof clientName === "string" ? { clientName } : {}),
    };
  }

  static toStatus(payload: unknown): McpServerStatus
  {
    if (!McpServerWire.isRecord(payload) || payload["state"] !== "running") {
      return { state: "stopped" };
    }

    const { url, exposure, port } = payload;
    const valid = typeof url === "string" && typeof port === "number" && (exposure === "loopback" || exposure === "network");

    if (!valid) {
      return { state: "stopped" };
    }

    return { state: "running", url, exposure, port };
  }

  private static isRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
