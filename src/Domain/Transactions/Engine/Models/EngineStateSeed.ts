import { BaseLayer } from "@/Domain/Layers/Models/BaseLayer";
import { ParameterBindingValidator } from "@/Domain/Parameters/Models/ParameterBindingValidator";
import { ParameterDefinitionValidator } from "@/Domain/Parameters/Models/ParameterDefinitionValidator";
import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { EngineInitialState } from "../Interfaces/EngineInitialState";
import { StateFreezer } from "./StateFreezer";

export class EngineStateSeed
{
  static from(initial: EngineInitialState, revision: number): DocumentState
  {
    const parsedArtwork = SvgTreeParser.parse(initial.artwork);

    const normalized = BaseLayer.ensure({ manifest: initial.manifest, artwork: parsedArtwork }, {
      reparentRoots: true,
    });

    const state = StateFreezer.freeze({
      revision,
      manifest: normalized.manifest,
      artwork: normalized.artwork,
      preview: initial.preview,
      references: initial.references,
    });

    EngineStateSeed.validateParameters(state);

    return state;
  }

  private static validateParameters(state: DocumentState): void
  {
    ParameterDefinitionValidator.validateDefinitions(state.manifest);
    ParameterBindingValidator.validatePresentHostBindings(state.manifest, state.artwork);
  }
}
