import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import type { OAuthCallbackStart } from "@/Application/Ports/Types/OAuthCallbackStart";

export interface OAuthLoopbackPort
{
  openExternalUrl(url: string): Promise<void>;
  beginOAuthCallback(request?: OAuthCallbackRequest): Promise<OAuthCallbackStart>;
  awaitOAuthCallback(sessionId: string, timeoutMs?: number): Promise<string>;
  cancelOAuthCallback(sessionId: string): Promise<void>;
}
