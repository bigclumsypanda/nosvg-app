import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiAuthLoginRequest } from "@/Application/Providers/Pi/Types/PiAuthLoginRequest";
import type { PiAuthMethod } from "@/Application/Providers/Pi/Types/PiAuthMethod";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import type { PiAuthRefreshOutcome } from "@/Application/Providers/Pi/Types/PiAuthRefreshOutcome";
import type { PiAuthServiceDependencies } from "../Interfaces/PiAuthServiceDependencies";
import { PiAuthErrorMapper } from "./PiAuthErrorMapper";
import { PiAuthInteractionAdapter } from "./PiAuthInteractionAdapter";
import { PiRequestAuthMapper } from "./PiRequestAuthMapper";

export class PiAuthServiceFactory
{
  static create(dependencies: PiAuthServiceDependencies): PiAuthPort
  {
    return {
      getMethods: (providerId: string): Promise<readonly PiAuthMethod[]> => PiAuthServiceFactory.getMethods(dependencies, providerId),
      login: (request: PiAuthLoginRequest): Promise<PiAuthOutcome> => PiAuthServiceFactory.login(dependencies, request),
      logout: (providerId: string): Promise<void> => PiAuthServiceFactory.logout(dependencies, providerId),
      refresh: (providerId: string, signal?: AbortSignal): Promise<PiAuthRefreshOutcome> => PiAuthServiceFactory.refresh(dependencies, providerId, signal),
    };
  }

  private static async getMethods(dependencies: PiAuthServiceDependencies, providerId: string): Promise<readonly PiAuthMethod[]>
  {
    await dependencies.registrar.register(providerId);
    const provider = dependencies.models.getProvider(providerId);

    if (provider === undefined) {
      return [];
    }

    const methods: PiAuthMethod[] = [];

    if (provider.auth.apiKey !== undefined) {
      methods.push({ id: "api_key", label: provider.auth.apiKey.name, isSubscription: false });
    }

    if (provider.auth.oauth !== undefined) {
      methods.push({
        id: "oauth",
        label: provider.auth.oauth.loginLabel ?? provider.auth.oauth.name,
        isSubscription: provider.auth.oauth.isSubscription === true,
      });
    }

    return methods;
  }

  private static async login(dependencies: PiAuthServiceDependencies, request: PiAuthLoginRequest): Promise<PiAuthOutcome>
  {
    await dependencies.registrar.register(request.providerId);

    if (request.method === "oauth" && dependencies.helper === undefined) {
      return {
        status: "unsupported",
        reason: "oauth-requires-auth-helper",
        message: "Subscription login requires the desktop auth helper, which is not available in this build.",
      };
    }

    try {
      await PiAuthServiceFactory.runLogin(dependencies, request);
      dependencies.notifier.notify();

      return { status: "completed" };
    } catch (error) {
      return PiAuthErrorMapper.outcome(error, request.signal.aborted);
    }
  }

  private static async runLogin(dependencies: PiAuthServiceDependencies, request: PiAuthLoginRequest): Promise<void>
  {
    if (request.method === "api_key") {
      await dependencies.models.login(request.providerId, "api_key", PiAuthInteractionAdapter.toInteraction(request.interaction));

      return;
    }

    const helper = dependencies.helper;

    if (helper === undefined) {
      throw new Error("the auth helper is not configured");
    }

    const credential = await helper.login({
      providerId: request.providerId,
      interaction: request.interaction,
      signal: request.signal,
    });

    await dependencies.credentials.modify(request.providerId, () => Promise.resolve(credential), { signal: request.signal });
  }

  private static async logout(dependencies: PiAuthServiceDependencies, providerId: string): Promise<void>
  {
    await dependencies.registrar.register(providerId);
    await dependencies.models.logout(providerId);
    dependencies.notifier.notify();
  }

  private static async refresh(dependencies: PiAuthServiceDependencies, providerId: string, signal: AbortSignal | undefined): Promise<PiAuthRefreshOutcome>
  {
    await dependencies.registrar.register(providerId);

    try {
      const result = signal === undefined ? await dependencies.models.getAuth(providerId) : await dependencies.models.getAuth(providerId, { signal });

      if (result === undefined) {
        return { status: "not-configured" };
      }

      return { status: "resolved", auth: PiRequestAuthMapper.fromAuthResult(result) };
    } catch (error) {
      if (signal?.aborted === true) {
        return { status: "failed", category: "cancelled", message: PiAuthErrorMapper.message(error) };
      }

      return PiAuthErrorMapper.refreshOutcome(error, dependencies.helper !== undefined);
    }
  }
}
