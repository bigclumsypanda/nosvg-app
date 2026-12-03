import type { ChatAttachmentRef } from "../Interfaces/ChatAttachmentRef";
import type { ReferenceImageRejection } from "../Interfaces/ReferenceImageRejection";

export type PrepareReferenceImageResult = { readonly attachment: ChatAttachmentRef } | { readonly rejection: ReferenceImageRejection };
