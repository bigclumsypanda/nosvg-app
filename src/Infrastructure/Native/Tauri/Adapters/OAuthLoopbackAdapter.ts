import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import type { OAuthCallbackStart } from "@/Application/Ports/Types/OAuthCallbackStart";

export class OAuthLoopbackAdapter
{
  static create(): OAuthLoopbackPort
  {
    return {
      async openExternalUrl(url: string): Promise<void>
      {
        try {
          await invoke<void>("oauth.open_external", { request: { url } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async beginOAuthCallback(request?: OAuthCallbackRequest): Promise<OAuthCallbackStart>
      {
        try {
          return await invoke<OAuthCallbackStart>("oauth.begin_callback", {
            request: {
              ...(request?.port === undefined ? {} : { port: request.port }),
              ...(request?.path === undefined ? {} : { path: request.path }),
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async awaitOAuthCallback(sessionId: string, timeoutMs?: number): Promise<string>
      {
        try {
          return await invoke<string>("oauth.await_callback", {
            request: {
              sessionId,
              ...(timeoutMs === undefined ? {} : { timeoutMs }),
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async cancelOAuthCallback(sessionId: string): Promise<void>
      {
        try {
          await invoke<void>("oauth.cancel_callback", { request: { sessionId } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
