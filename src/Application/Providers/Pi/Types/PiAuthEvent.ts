export type PiAuthEvent = { readonly type: "info"; readonly message: string; readonly links?: readonly PiAuthInfoLink[] } | {
  readonly type: "auth-url";
  readonly url: string;
  readonly instructions?: string;
} | {
  readonly type: "device-code";
  readonly userCode: string;
  readonly verificationUri: string;
  readonly intervalSeconds?: number;
  readonly expiresInSeconds?: number;
} | { readonly type: "progress"; readonly message: string };

export interface PiAuthInfoLink
{
  readonly url: string;
  readonly label?: string;
}
