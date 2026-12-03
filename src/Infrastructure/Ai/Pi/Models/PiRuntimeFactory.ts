import { createModels } from "@earendil-works/pi-ai";
import type { MutableModels } from "@earendil-works/pi-ai";

import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { PiAuthHelperPort } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import { PiModelVisibilityStore } from "@/Application/Providers/Pi/Models/PiModelVisibilityStore";
import { PI_MODELS_DEV_PROVIDER_IDS } from "../Config/PiBuiltinProviderHosts";
import type { PiRuntimeDependencies } from "../Interfaces/PiRuntimeDependencies";
import { ModelsDevCatalogClient } from "./ModelsDevCatalogClient";
import { PiAuthHelperFactory } from "./PiAuthHelperFactory";
import { PiAuthServiceFactory } from "./PiAuthServiceFactory";
import { PiCredentialStoreFactory } from "./PiCredentialStoreFactory";
import { PiModelRuntimeFactory } from "./PiModelRuntimeFactory";
import { PiProviderChangeNotifier } from "./PiProviderChangeNotifier";
import { PiProviderRegistrar } from "./PiProviderRegistrar";
import { PiProviderRegistryFactory } from "./PiProviderRegistryFactory";

export class PiRuntimeFactory
{
  static create(dependencies: PiRuntimeDependencies): PiAppRuntime
  {
    const notifier = new PiProviderChangeNotifier();

    const credentials = PiCredentialStoreFactory.create({
      port: dependencies.credentialPort,
      listProviderIds: () => PiProviderRegistrar.listProviderIds(dependencies.repository),
    });

    const models = createModels({ credentials });
    const registrar = new PiProviderRegistrar(models, dependencies.repository, dependencies.providerHttp);
    const now = dependencies.now ?? (() => new Date().toISOString());
    const helper = PiRuntimeFactory.resolveHelper(dependencies, models, registrar);
    const modelCatalog = PiRuntimeFactory.modelCatalog(dependencies);

    return {
      modelRuntime: PiModelRuntimeFactory.create({
        models,
        registrar,
        repository: dependencies.repository,
        ...(dependencies.providerHttp === undefined ? {} : { providerHttp: dependencies.providerHttp }),
      }),
      providerRegistry: PiProviderRegistryFactory.create({
        models,
        repository: dependencies.repository,
        registrar,
        notifier,
        visibility: new PiModelVisibilityStore(dependencies.modelVisibilityStorage, now),
        now,
        ...(dependencies.providerHttp === undefined ? {} : { providerHttp: dependencies.providerHttp }),
        ...(modelCatalog === undefined ? {} : { modelCatalog }),
      }),
      authPort: PiAuthServiceFactory.create({
        models,
        credentials,
        registrar,
        notifier,
        ...(helper === undefined ? {} : { helper }),
      }),
    };
  }

  private static modelCatalog(dependencies: PiRuntimeDependencies): ModelsDevCatalogClient | undefined
  {
    if (dependencies.modelCatalog === undefined) {
      return undefined;
    }

    return new ModelsDevCatalogClient(dependencies.modelCatalog, PI_MODELS_DEV_PROVIDER_IDS);
  }

  private static resolveHelper(dependencies: PiRuntimeDependencies, models: MutableModels, registrar: PiProviderRegistrar): PiAuthHelperPort | undefined
  {
    if (dependencies.helper === null) {
      return undefined;
    }

    if (dependencies.helper !== undefined) {
      return dependencies.helper;
    }

    return PiRuntimeFactory.subscriptionHelper(dependencies, models, registrar);
  }

  private static subscriptionHelper(dependencies: PiRuntimeDependencies, models: MutableModels, registrar: PiProviderRegistrar): PiAuthHelperPort | undefined
  {
    if (dependencies.loopback === undefined) {
      return undefined;
    }

    return PiAuthHelperFactory.create({
      models,
      registrar,
      loopback: dependencies.loopback,
      ...(dependencies.providerHttp === undefined ? {} : { providerHttp: dependencies.providerHttp }),
    });
  }
}
