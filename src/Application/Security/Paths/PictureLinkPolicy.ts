import { ProviderDestinationValidator } from "./ProviderDestinationValidator";

export class PictureLinkPolicy
{
  static check(url: string): URL
  {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      throw new Error(`${url} is not a link`);
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`${parsed.protocol} links cannot be downloaded; use https://`);
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("links with a user name or password are refused");
    }

    if (parsed.protocol === "http:" && !ProviderDestinationValidator.isLoopbackProviderHost(parsed.hostname)) {
      throw new Error("plain http:// links work only on this computer; use https://");
    }

    parsed.hash = "";

    return parsed;
  }
}
