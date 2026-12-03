import type { ProjectReferenceImage } from "@/Application/Projects/References/Interfaces/ProjectReferenceImage";

export function pngImage(extraBytes = 4, size = { width: 32, height: 24 }): ProjectReferenceImage
{
  return {
    bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array<number>(extraBytes).fill(7)]),
    mediaType: "image/png",
    width: size.width,
    height: size.height,
  };
}
