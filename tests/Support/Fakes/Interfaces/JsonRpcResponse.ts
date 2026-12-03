export interface JsonRpcResponse
{
  readonly jsonrpc: "2.0";
  readonly id?: string | number;
  readonly result?: unknown;
  readonly error?: unknown;
}
