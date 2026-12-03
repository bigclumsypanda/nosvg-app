import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiAuthLoginRequest } from "@/Application/Providers/Pi/Types/PiAuthLoginRequest";
import type { PiAuthMethod } from "@/Application/Providers/Pi/Types/PiAuthMethod";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import type { PiAuthRefreshOutcome } from "@/Application/Providers/Pi/Types/PiAuthRefreshOutcome";

export class FakePiAuthPort implements PiAuthPort
{
  methods: readonly PiAuthMethod[] = [];
  outcome: PiAuthOutcome = { status: "completed" };
  readonly logins: PiAuthLoginRequest[] = [];
  readonly logouts: string[] = [];

  getMethods(): Promise<readonly PiAuthMethod[]>
  {
    return Promise.resolve(this.methods);
  }

  login(request: PiAuthLoginRequest): Promise<PiAuthOutcome>
  {
    this.logins.push(request);

    return Promise.resolve(this.outcome);
  }

  logout(providerId: string): Promise<void>
  {
    this.logouts.push(providerId);

    return Promise.resolve();
  }

  refresh(): Promise<PiAuthRefreshOutcome>
  {
    return Promise.resolve({ status: "not-configured" });
  }
}
