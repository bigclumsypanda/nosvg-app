import type { AuthResult } from "@earendil-works/pi-ai";

import type { PiRequestAuth } from "@/Application/Providers/Pi/Types/PiRequestAuth";

export class PiRequestAuthMapper
{
  static fromAuthResult(result: AuthResult): PiRequestAuth
  {
    const headers = PiRequestAuthMapper.headers(result.auth.headers);

    return {
      ...(result.auth.apiKey === undefined ? {} : { apiKey: result.auth.apiKey }),
      ...(headers === undefined ? {} : { headers }),
      ...(result.auth.baseUrl === undefined ? {} : { baseUrl: result.auth.baseUrl }),
      ...(result.source === undefined ? {} : { source: result.source }),
    };
  }

  private static headers(value: Readonly<Record<string, string | null>> | undefined): Readonly<Record<string, string>> | undefined
  {
    if (value === undefined) {
      return undefined;
    }

    const entries = Object.entries(value).filter((entry): entry is [string, string] => entry[1] !== null);

    return entries.length === 0 ? undefined : Object.fromEntries(entries);
  }
}
