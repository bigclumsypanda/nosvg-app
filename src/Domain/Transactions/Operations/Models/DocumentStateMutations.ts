import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { DocumentState } from "../Interfaces/DocumentState";

export class DocumentStateMutations
{
  static withArtwork(state: DocumentState, artwork: SvgTree): DocumentState
  {
    return { ...state, artwork };
  }

  static withManifest(state: DocumentState, manifest: NoSvgManifest): DocumentState
  {
    return { ...state, manifest };
  }
}
