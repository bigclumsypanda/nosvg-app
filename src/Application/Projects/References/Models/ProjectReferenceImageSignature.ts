import type { ProjectReferenceMediaType } from "@/Domain/Project/Types/ProjectReferenceMediaType";

import { JPEG_SIGNATURE, PNG_SIGNATURE } from "../Config/ProjectReferenceImageSignatures";

export class ProjectReferenceImageSignature
{
  static detect(bytes: Uint8Array): ProjectReferenceMediaType | null
  {
    if (ProjectReferenceImageSignature.startsWith(bytes, PNG_SIGNATURE)) {
      return "image/png";
    }

    if (ProjectReferenceImageSignature.startsWith(bytes, JPEG_SIGNATURE)) {
      return "image/jpeg";
    }

    return null;
  }

  static extension(mediaType: ProjectReferenceMediaType): "png" | "jpg"
  {
    return mediaType === "image/png" ? "png" : "jpg";
  }

  private static startsWith(bytes: Uint8Array, signature: readonly number[]): boolean
  {
    return signature.every((value, index) => bytes[index] === value);
  }
}
