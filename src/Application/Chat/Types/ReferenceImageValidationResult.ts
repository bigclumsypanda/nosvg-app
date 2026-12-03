import type { ValidatedReferenceImage } from "../Interfaces/ValidatedReferenceImage";
import type { ReferenceImageIssueCode } from "./ReferenceImageIssueCode";

export type ReferenceImageValidationResult = { readonly valid: ValidatedReferenceImage } | { readonly rejection: ReferenceImageIssueCode };
