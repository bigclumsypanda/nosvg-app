import { createProvider } from "@earendil-works/pi-ai";
import type { Api, Model, Provider, ProviderAuth } from "@earendil-works/pi-ai";

import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { EagerSubscriptionOAuthFactory } from "@/Application/Providers/Pi/Subscription/Models/EagerSubscriptionOAuthFactory";
import { PiProviderApis } from "../Config/PiProviderApis";
import { PiProviderFactories } from "../Config/PiProviderFactories";
import type { PiProviderSeed } from "../Interfaces/PiProviderSeed";
import { PiCatalogSibling } from "./PiCatalogSibling";
import { PiKeylessStreams } from "./PiKeylessStreams";
import { PiModelSynthesizer } from "./PiModelSynthesizer";
import { PiOpenCodeHeaders } from "./PiOpenCodeHeaders";
import { PiProviderAuthFactory } from "./PiProviderAuthFactory";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";

export class PiProviderBuilder
{
  static async build(profile: ProviderProfile, seeds: readonly PiProviderSeed[], providerHttp?: ProviderHttpPort): Promise<Provider>
  {
    const byKind = await PiProviderFactories.forKind(profile.kind);

    if (byKind !== null) {
      return PiProviderBuilder.rebindBuiltIn(profile, byKind, seeds, providerHttp);
    }

    const byBaseUrl = await PiProviderFactories.forBaseUrl(profile.baseUrl);

    if (byBaseUrl !== null) {
      return PiProviderBuilder.rebindMatched(profile, byBaseUrl, seeds, providerHttp);
    }

    return PiProviderBuilder.buildCustom(profile, seeds);
  }

  static async catalogModelIds(profile: ProviderProfile): Promise<ReadonlySet<string>>
  {
    const byKind = await PiProviderFactories.forKind(profile.kind);

    if (byKind !== null) {
      return new Set(byKind.getModels().map((model) => model.id));
    }

    const byBaseUrl = await PiProviderFactories.forBaseUrl(profile.baseUrl);

    return byBaseUrl === null ? new Set() : new Set(byBaseUrl.getModels().map((model) => model.id));
  }

  private static rebindBuiltIn(profile: ProviderProfile, base: Provider, seeds: readonly PiProviderSeed[], providerHttp: ProviderHttpPort | undefined): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const models = base.getModels().map((model) => PiProviderBuilder.rebindModel(profile, model));
    PiProviderBuilder.appendMissing(profile, models, seeds, api);

    return {
      ...base,
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderBuilder.subscriptionAuth(profile, base.id, base.auth, providerHttp),
      getModels: () => models,
    };
  }

  private static rebindMatched(profile: ProviderProfile, base: Provider, seeds: readonly PiProviderSeed[], providerHttp: ProviderHttpPort | undefined): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const catalog = base.getModels();

    const models = seeds.length === 0 ? catalog.map((model) => PiProviderBuilder.rebindProvider(profile, model)) : seeds.map((seed) => {
      const matched = catalog.find((model) => model.id === seed.modelId);

      return matched === undefined ? PiModelSynthesizer.synthesize(profile, seed, api) : PiProviderBuilder.rebindProvider(profile, matched);
    });

    const provider: Provider = {
      ...base,
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderBuilder.subscriptionAuth(profile, base.id, base.auth, providerHttp),
      getModels: () => models,
    };

    const sessionHeader = PiProviderFactories.sessionHeader(profile.baseUrl);

    return sessionHeader === undefined ? provider : PiOpenCodeHeaders.wrap(provider, sessionHeader);
  }

  private static buildCustom(profile: ProviderProfile, seeds: readonly PiProviderSeed[]): Provider
  {
    const api = PiProviderApis.apiName(profile.kind);
    const streams = PiProviderApis.streams(profile.kind);

    return createProvider({
      id: profile.id,
      name: profile.name,
      baseUrl: profile.baseUrl,
      auth: PiProviderAuthFactory.create(profile),
      models: seeds.map((seed) => PiModelSynthesizer.synthesize(profile, seed, api)),
      api: PiProviderAuthFactory.allowsKeylessAuth(profile) ? PiKeylessStreams.wrap(streams) : streams,
    });
  }

  private static subscriptionAuth(profile: ProviderProfile, baseId: string, baseAuth: ProviderAuth, providerHttp: ProviderHttpPort | undefined): ProviderAuth
  {
    if (baseAuth.oauth === undefined) {
      return baseAuth;
    }

    const fetchImpl = PiProviderFetchFactory.create(profile, providerHttp, "oauth-login") ?? globalThis.fetch;
    const eager = EagerSubscriptionOAuthFactory.forProvider(profile.kind, baseId, fetchImpl);

    if (eager === undefined) {
      return baseAuth.apiKey === undefined ? {} : { apiKey: baseAuth.apiKey };
    }

    return { ...baseAuth, oauth: eager };
  }

  private static appendMissing(profile: ProviderProfile, models: Model<Api>[], seeds: readonly PiProviderSeed[], api: Api): void
  {
    const catalog = [...models];

    for (const seed of seeds) {
      if (models.some((model) => model.id === seed.modelId)) {
        continue;
      }

      const sibling = PiCatalogSibling.of(catalog, seed.modelId);

      models.push(sibling === undefined ? PiModelSynthesizer.synthesize(profile, seed, api) : PiModelSynthesizer.inherit(profile, seed, sibling));
    }
  }

  private static rebindModel(profile: ProviderProfile, model: Model<Api>): Model<Api>
  {
    return {
      ...model,
      provider: profile.id,
      baseUrl: profile.baseUrl,
    };
  }

  private static rebindProvider(profile: ProviderProfile, model: Model<Api>): Model<Api>
  {
    return PiProviderBuilder.sameOrigin(model.baseUrl, profile.baseUrl) ? { ...model, provider: profile.id } : PiProviderBuilder.rebindModel(profile, model);
  }

  private static sameOrigin(left: string, right: string): boolean
  {
    try {
      return new URL(left).origin === new URL(right).origin;
    } catch {
      return false;
    }
  }
}
