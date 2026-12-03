import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import type { FakeMcpHttpServerOptions } from "./Interfaces/FakeMcpHttpServerOptions";
import type { JsonRpcMessage } from "./Interfaces/JsonRpcMessage";
import type { JsonRpcResponse } from "./Interfaces/JsonRpcResponse";

export class FakeMcpHttpServer
{
  readonly requests: JsonRpcMessage[] = [];
  private readonly options: FakeMcpHttpServerOptions;
  private readonly server: Server;
  private sseResponse: ServerResponse | null = null;
  private readonly delays = new Set<ReturnType<typeof setTimeout>>();

  constructor(options: FakeMcpHttpServerOptions = {})
  {
    this.options = options;

    this.server = createServer((request, response) => {
      void this.handle(request, response);
    });
  }

  async start(): Promise<string>
  {
    return new Promise<string>((resolve) => {
      this.server.listen(0, "127.0.0.1", () => {
        const address = this.server.address() as AddressInfo;

        resolve(`http://127.0.0.1:${address.port}/`);
      });
    });
  }

  async stop(): Promise<void>
  {
    this.sseResponse?.end();
    this.sseResponse = null;

    const closed = new Promise<void>((resolve, reject) => {
      this.server.close((error) => (error === undefined ? resolve() : reject(error)));
    });

    for (const timer of this.delays) {
      clearTimeout(timer);
    }

    this.delays.clear();
    this.server.closeAllConnections();

    return closed;
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void>
  {
    if (request.method === "GET") {
      if (this.options.mode === "sse") {
        this.openSseStream(response);

        return;
      }

      response.writeHead(405).end();

      return;
    }

    if (request.method !== "POST") {
      response.writeHead(405).end();

      return;
    }

    const body = await FakeMcpHttpServer.readBody(request);

    if (request.url?.startsWith("/messages") === true) {
      const message = JSON.parse(body) as JsonRpcMessage;

      response.writeHead(202).end();

      if (message.id !== undefined) {
        this.respondOverSse(message);
      }

      return;
    }

    if (this.options.mode === "sse") {
      response.writeHead(404).end();

      return;
    }

    const message = JSON.parse(body) as JsonRpcMessage;

    if (message.id === undefined) {
      response.writeHead(202).end();

      return;
    }

    const reply = await this.reply(message);

    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
  }

  private openSseStream(response: ServerResponse): void
  {
    response.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
    });

    response.write("event: endpoint\ndata: /messages\n\n");
    this.sseResponse = response;
  }

  private respondOverSse(message: JsonRpcMessage): void
  {
    if (this.sseResponse === null) {
      return;
    }

    void this.reply(message).then((reply) => {
      this.sseResponse?.write(`data: ${JSON.stringify(reply)}\n\n`);
    });
  }

  private async reply(message: JsonRpcMessage): Promise<JsonRpcResponse>
  {
    this.requests.push(message);

    if (message.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: message.id,
        result: {
          protocolVersion: message.params?.["protocolVersion"] ?? "2025-11-25",
          capabilities: { tools: {} },
          serverInfo: { name: "fake", version: "1.0.0" },
        },
      };
    }

    if (message.method === "tools/list") {
      return { jsonrpc: "2.0", id: message.id, result: { tools: this.options.tools ?? [] } };
    }

    if (message.method === "tools/call") {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.delays.delete(timer);
          resolve();
        }, this.options.delayMs ?? 0);

        this.delays.add(timer);
      });

      const content = this.options.failTool === true ? [{ type: "text", text: "boom" }] : [{ type: "text", text: "ok" }];

      return {
        jsonrpc: "2.0",
        id: message.id,
        result: { content, ...(this.options.failTool === true ? { isError: true } : {}) },
      };
    }

    return {
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: `method not found: ${String(message.method)}` },
    };
  }

  private static readBody(request: IncomingMessage): Promise<string>
  {
    return new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = [];

      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      request.on("error", reject);
    });
  }
}
