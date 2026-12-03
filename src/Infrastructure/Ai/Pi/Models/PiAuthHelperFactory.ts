import type { Credential } from "@earendil-works/pi-ai";

import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { PiAuthHelperLoginInput, PiAuthHelperPort } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import { SubscriptionOAuthStrategyFactory } from "@/Application/Providers/Pi/Subscription/Models/SubscriptionOAuthStrategyFactory";
import { PiProviderFactories } from "../Config/PiProviderFactories";
import type { PiAuthHelperDependencies } from "../Interfaces/PiAuthHelperDependencies";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";

export class PiAuthHelperFactory
{
  static create(dependencies: PiAuthHelperDependencies): PiAuthHelperPort
  {
    return {
      login: (input: PiAuthHelperLoginInput): Promise<Credential> => PiAuthHelperFactory.login(dependencies, input),
      refresh: (providerId: string, credential: Credential, signal: AbortSignal): Promise<Credential> => PiAuthHelperFactory.refresh(dependencies, providerId, credential, signal),
    };
  }

  private static async login(dependencies: PiAuthHelperDependencies, input: PiAuthHelperLoginInput): Promise<Credential>
  {
    const profile = dependencies.registrar.profile(input.providerId);

    if (profile === undefined) {
      throw new Error(`no provider profile is registered for '${input.providerId}'`);
    }

    const strategy = SubscriptionOAuthStrategyFactory.forProvider(profile.kind, await PiProviderFactories.builtinId(profile));

    if (strategy === undefined) {
      throw new Error(`provider kind '${profile.kind}' has no subscription login`);
    }

    return strategy.login({
      interaction: input.interaction,
      loopback: dependencies.loopback,
      fetchImpl: PiAuthHelperFactory.fetchImpl(dependencies, input.providerId),
      signal: input.signal,
    });
  }

  private static async refresh(dependencies: PiAuthHelperDependencies, providerId: string, credential: Credential, signal: AbortSignal): Promise<Credential>
  {
    if (credential.type !== "oauth") {
      throw new Error("subscription refresh requires an OAuth credential");
    }

    const oauth = dependencies.models.getProvider(providerId)?.auth.oauth;

    if (oauth === undefined) {
      throw new Error(`provider '${providerId}' has no subscription auth`);
    }

    return oauth.refresh(credential, signal);
  }

  private static fetchImpl(dependencies: PiAuthHelperDependencies, providerId: string): ProviderFetch
  {
    const profile = dependencies.registrar.profile(providerId);

    if (profile === undefined || dependencies.providerHttp === undefined) {
      return globalThis.fetch;
    }

    // Fail closed: with a native transport the token exchange must ride the destination policy; global fetch would bypass it.
    const scoped = PiProviderFetchFactory.create(profile, dependencies.providerHttp, "oauth-login");

    if (scoped === undefined) {
      throw new Error(`provider '${providerId}' destination policy rejects the subscription token endpoint`);
    }

    return scoped;
  }
}
