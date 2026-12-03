import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { DocumentState } from "../Interfaces/DocumentState";
import type { DocumentOperation } from "../Types/DocumentOperation";
import { DocumentStateMutations } from "./DocumentStateMutations";
import { OperationError } from "./OperationError";

export class PropertyOperations
{
  static applySetProperty(state: DocumentState, op: Extract<DocumentOperation, { type: "set_property" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`set_property: target '${op.targetId}' not found`, op);
    }

    return DocumentStateMutations.withArtwork(state, SvgMutations.setAttribute(state.artwork, resolved.path, op.attribute, op.value));
  }

  static applySetText(state: DocumentState, op: Extract<DocumentOperation, { type: "set_text" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`set_text: target '${op.targetId}' not found`, op);
    }

    if (resolved.node.name !== "text" && resolved.node.name !== "tspan") {
      throw new OperationError(`set_text: target '${op.targetId}' is <${resolved.node.name}>, not a text element`, op);
    }

    return DocumentStateMutations.withArtwork(state, SvgMutations.setTextContent(state.artwork, resolved.path, op.text));
  }

  static applySetTransform(state: DocumentState, op: Extract<DocumentOperation, { type: "set_transform" }>): DocumentState
  {
    const resolved = SvgNavigation.resolveTarget(state.artwork, op.targetId);

    if (resolved === undefined) {
      throw new OperationError(`set_transform: target '${op.targetId}' not found`, op);
    }

    const transform = op.transform.trim() === "none" ? null : op.transform;

    return DocumentStateMutations.withArtwork(state, SvgMutations.setAttribute(state.artwork, resolved.path, "transform", transform));
  }
}
