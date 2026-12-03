import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import type { OAuthCallbackStart } from "@/Application/Ports/Types/OAuthCallbackStart";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const oauthLoopbackMockMethods = {
  openExternalUrl(this: MockNativeBridge, url: string): Promise<void>
  {
    this.calls.push("openExternalUrl");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.openedExternalUrls.push(url);

    return Promise.resolve();
  },

  beginOAuthCallback(this: MockNativeBridge, request?: OAuthCallbackRequest): Promise<OAuthCallbackStart>
  {
    this.calls.push("beginOAuthCallback");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const port = request?.port ?? 9;
    const path = request?.path ?? "/callback";
    const host = request?.port === undefined ? "127.0.0.1" : "localhost";

    return Promise.resolve({ sessionId: "mock-oauth-session", redirectUrl: `http://${host}:${port}${path}` });
  },

  awaitOAuthCallback(this: MockNativeBridge, _sessionId: string): Promise<string>
  {
    this.calls.push("awaitOAuthCallback");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (this.nextOAuthCallbackUrl === null) {
      return new Promise<string>(() => undefined);
    }

    return Promise.resolve(this.nextOAuthCallbackUrl);
  },

  cancelOAuthCallback(this: MockNativeBridge, _sessionId: string): Promise<void>
  {
    this.calls.push("cancelOAuthCallback");

    return Promise.resolve();
  },
};
