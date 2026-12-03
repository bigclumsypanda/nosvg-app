import type { MutableModels } from "@earendil-works/pi-ai";

import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";
import { PiProviderBuilder } from "./PiProviderBuilder";
import { PiProviderSeedFactory } from "./PiProviderSeedFactory";

export class PiProviderRegistrar
{
  private readonly models: MutableModels;
  private readonly repository: ProviderRepository;
  private readonly providerHttp: ProviderHttpPort | undefined;
  private readonly profiles = new Map<string, ProviderProfile>();

  constructor(models: MutableModels, repository: ProviderRepository, providerHttp?: ProviderHttpPort)
  {
    this.models = models;
    this.repository = repository;
    this.providerHttp = providerHttp;
  }

  static async listProviderIds(repository: ProviderRepository): Promise<readonly string[]>
  {
    const records = await repository.listProfiles();

    return records.map((record) => record.id);
  }

  profile(profileId: string): ProviderProfile | undefined
  {
    return this.profiles.get(profileId);
  }

  async register(profileId: string, extraModelId?: string): Promise<void>
  {
    const record = await this.repository.getProfile(profileId);

    if (record === null) {
      return;
    }

    const profile = ProviderProfileMapper.fromRecord(record);
    this.profiles.set(profileId, profile);
    const storedModels = await this.repository.listModels(profileId);
    const seeds = storedModels.map((model) => PiProviderSeedFactory.fromRecord(model));

    if (extraModelId !== undefined && !seeds.some((seed) => seed.modelId === extraModelId)) {
      seeds.push(PiProviderSeedFactory.unknown(extraModelId));
    }

    this.models.setProvider(await PiProviderBuilder.build(profile, seeds, this.providerHttp));
  }
}
