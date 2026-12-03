import type { Usage } from "@earendil-works/pi-ai";

export class PiUsageDefaults
{
  static empty(): Usage
  {
    return {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    };
  }
}
