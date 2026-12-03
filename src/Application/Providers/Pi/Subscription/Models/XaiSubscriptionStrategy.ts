import type { Credential } from "@earendil-works/pi-ai";

import { XAI_CLIENT_ID, XAI_DEFAULT_POLL_SECONDS, XAI_DEVICE_CODE_URL, XAI_REFERRER, XAI_SCOPE, XAI_SLOW_DOWN_SECONDS, XAI_TOKEN_URL } from "../Config/XaiOAuthConfig";
import type { SubscriptionOAuthStrategy } from "../Interfaces/SubscriptionOAuthStrategy";
import type { XaiDeviceCode } from "../Interfaces/XaiDeviceCode";
import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";
import { XaiOAuthClient } from "./XaiOAuthClient";

export class XaiSubscriptionStrategy implements SubscriptionOAuthStrategy
{
  async login(input: SubscriptionOAuthLoginInput): Promise<Credential>
  {
    input.signal.throwIfAborted();

    const device = await XaiSubscriptionStrategy.deviceCode(input);
    input.interaction.notify({ type: "device-code", userCode: device.userCode, verificationUri: device.verificationUri });
    await input.loopback.openExternalUrl(device.verificationUri).catch(() => undefined);

    return XaiSubscriptionStrategy.poll(input, device);
  }

  private static async deviceCode(input: SubscriptionOAuthLoginInput): Promise<XaiDeviceCode>
  {
    const response = await XaiOAuthClient.post(input.fetchImpl, XAI_DEVICE_CODE_URL, { client_id: XAI_CLIENT_ID, scope: XAI_SCOPE, referrer: XAI_REFERRER }, input.signal);

    if (!response.ok) {
      throw XaiOAuthClient.failure("device authorization", response);
    }

    const body = response.body;
    const deviceCode = body["device_code"];
    const userCode = body["user_code"];
    const expiresIn = body["expires_in"];
    const interval = body["interval"];
    const complete = body["verification_uri_complete"];
    const page = typeof complete === "string" && complete !== "" ? complete : body["verification_uri"];

    if (typeof deviceCode !== "string" || typeof userCode !== "string" || typeof page !== "string" || typeof expiresIn !== "number") {
      throw new Error("xAI device authorization response is missing required fields");
    }

    return {
      deviceCode,
      userCode,
      verificationUri: XaiSubscriptionStrategy.httpsPage(page),
      intervalSeconds: typeof interval === "number" && interval > 0 ? interval : XAI_DEFAULT_POLL_SECONDS,
      expiresAt: Date.now() + expiresIn * 1000,
    };
  }

  private static httpsPage(raw: string): string
  {
    const url = new URL(raw);

    if (url.protocol !== "https:") {
      throw new Error("xAI sent an untrusted verification page");
    }

    return url.href;
  }

  private static async poll(input: SubscriptionOAuthLoginInput, device: XaiDeviceCode): Promise<Credential>
  {
    let interval = device.intervalSeconds;

    while (Date.now() < device.expiresAt) {
      await XaiSubscriptionStrategy.sleep(interval * 1000, input.signal);

      const response = await XaiOAuthClient.post(input.fetchImpl, XAI_TOKEN_URL, {
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        client_id: XAI_CLIENT_ID,
        device_code: device.deviceCode,
      }, input.signal);

      if (response.ok) {
        return XaiOAuthClient.credential(response.body);
      }

      const error = response.body["error"];

      if (error === "slow_down") {
        interval += XAI_SLOW_DOWN_SECONDS;
      } else if (error !== "authorization_pending") {
        throw XaiOAuthClient.failure("sign-in", response);
      }
    }

    throw new Error("xAI sign-in timed out: the code was not confirmed in time");
  }

  private static sleep(ms: number, signal: AbortSignal): Promise<void>
  {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error("subscription login was cancelled"));

        return;
      }

      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("subscription login was cancelled"));
      };

      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);

      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}
