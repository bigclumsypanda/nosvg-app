import { CHATGPT_ACCOUNT_CLAIM } from "../Config/ChatGptOAuthConfig";

export class ChatGptAccountId
{
  static extract(accessToken: string): string
  {
    const segment = accessToken.split(".")[1];

    if (segment === undefined) {
      throw new Error("subscription token is not a signed JWT");
    }

    let payload: unknown;

    try {
      const padded = segment.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
      payload = JSON.parse(atob(padded));
    } catch {
      throw new Error("subscription token payload is not readable");
    }

    if (typeof payload !== "object" || payload === null) {
      throw new Error("subscription token is missing the ChatGPT account id");
    }

    const claim = (payload as Record<string, unknown>)[CHATGPT_ACCOUNT_CLAIM];

    if (typeof claim !== "object" || claim === null || typeof (claim as Record<string, unknown>)["chatgpt_account_id"] !== "string") {
      throw new Error("subscription token is missing the ChatGPT account id");
    }

    return (claim as Record<string, unknown>)["chatgpt_account_id"] as string;
  }
}
