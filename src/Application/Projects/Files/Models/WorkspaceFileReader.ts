import { PICTURE_MAGNIFIER } from "@/Application/Chat/Config/PictureMagnifierConfig";
import { DEFAULT_REFERENCE_IMAGE_LIMITS } from "@/Application/Chat/Config/ReferenceImageDefaults";
import { DocumentTextExtractor } from "@/Application/Chat/Documents/DocumentTextExtractor";
import { ReferenceImagePreparer } from "@/Application/Chat/Images/ReferenceImagePreparer";
import type { MagnifiedPicture } from "@/Application/Chat/Interfaces/MagnifiedPicture";
import type { MagnifierRequest } from "@/Application/Chat/Interfaces/MagnifierRequest";
import type { PictureMagnifier } from "@/Application/Chat/Interfaces/PictureMagnifier";
import type { ReferenceImageDecoder } from "@/Application/Chat/Interfaces/ReferenceImageDecoder";
import type { WorkspaceFilePort } from "@/Application/Ports/Interfaces/WorkspaceFilePort";
import { WORKSPACE_FILE_LIMITS } from "@/Domain/Project/Config/WorkspaceFileConfig";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { WORKSPACE_FILE_READING } from "../Config/WorkspaceFileReadingConfig";
import type { VectorFilePreparer } from "../Interfaces/VectorFilePreparer";
import type { PreparedWorkspaceFile } from "../Types/PreparedWorkspaceFile";
import type { WorkspaceFileReading } from "../Types/WorkspaceFileReading";

export class WorkspaceFileReader
{
  private readonly port: Pick<WorkspaceFilePort, "readWorkspaceFile">;
  private readonly images: ReferenceImagePreparer;
  private readonly vectors: VectorFilePreparer | null;
  private readonly magnifier: PictureMagnifier | null;
  private readonly prepared = new Map<string, Promise<PreparedWorkspaceFile>>();

  constructor(
    port: Pick<WorkspaceFilePort, "readWorkspaceFile">,
    options: { readonly vectors?: VectorFilePreparer; readonly decoder?: ReferenceImageDecoder; readonly magnifier?: PictureMagnifier } = {},
  )
  {
    const { vectors, decoder, magnifier } = options;

    this.port = port;
    this.vectors = vectors ?? null;
    this.magnifier = magnifier ?? null;
    this.images = new ReferenceImagePreparer({ limits: { ...DEFAULT_REFERENCE_IMAGE_LIMITS, maxBytes: WORKSPACE_FILE_LIMITS.maxFileBytes }, ...(decoder === undefined ? {} : { decoder }) });
  }

  async read(file: WorkspaceFile, part = 1): Promise<WorkspaceFileReading>
  {
    const prepared = await this.prepare(file);

    if (prepared.kind !== "document") {
      return prepared;
    }

    const parts = prepared.parts.length;
    const index = Math.min(Math.max(1, Math.round(part)), parts);

    return { kind: "document", text: prepared.parts[index - 1] ?? "", part: index, parts };
  }

  async magnify(file: WorkspaceFile, request: MagnifierRequest): Promise<MagnifiedPicture>
  {
    const vector = WorkspaceFiles.isVector(file);

    if (!vector && !WorkspaceFiles.isImage(file)) {
      throw new Error(`${file.name} is a document; the magnifier applies to pictures and SVG files.`);
    }

    if (this.magnifier === null) {
      throw new Error("pictures cannot be magnified here.");
    }

    const bytes = await this.bytes(file);

    return this.magnifier.magnify(vector ? { kind: "svg", svg: new TextDecoder().decode(bytes) } : { kind: "raster", bytes, mediaType: file.mediaType }, request);
  }

  private prepare(file: WorkspaceFile): Promise<PreparedWorkspaceFile>
  {
    const held = this.prepared.get(file.sha256);

    if (held !== undefined) {
      this.prepared.delete(file.sha256);
      this.prepared.set(file.sha256, held);

      return held;
    }

    const work = this.decode(file);

    work.catch(() => this.prepared.delete(file.sha256));
    this.prepared.set(file.sha256, work);

    const oldest = this.prepared.keys().next();

    if (this.prepared.size > WORKSPACE_FILE_READING.cachedFiles && oldest.done !== true) {
      this.prepared.delete(oldest.value);
    }

    return work;
  }

  private async decode(file: WorkspaceFile): Promise<PreparedWorkspaceFile>
  {
    const bytes = await this.bytes(file);

    if (WorkspaceFiles.isImage(file)) {
      return this.image(file, bytes);
    }

    if (WorkspaceFiles.isVector(file)) {
      return this.vector(file, bytes);
    }

    return WorkspaceFileReader.document(file, bytes);
  }

  private async image(file: WorkspaceFile, bytes: Uint8Array): Promise<PreparedWorkspaceFile>
  {
    const result = await this.images.prepare({ name: file.name, mimeType: file.mediaType, bytes });
    const match = "attachment" in result ? /^data:([^;]+);base64,(.+)$/u.exec(result.attachment.modelDataUrl ?? "") : null;

    if (!("attachment" in result) || match?.[1] === undefined || match[2] === undefined) {
      throw new Error(`${file.name} could not be read as a picture.`);
    }

    const { width, height } = result.attachment;

    if (this.magnifier !== null && width !== null && height !== null && Math.max(width, height) < PICTURE_MAGNIFIER.smallPictureSide) {
      try {
        const enlarged = await this.magnifier.magnify({ kind: "raster", bytes, mediaType: file.mediaType }, { region: null });

        return { kind: "image", mediaType: enlarged.mediaType, dataBase64: enlarged.dataBase64, width, height };
      } catch {
      }
    }

    return { kind: "image", mediaType: match[1], dataBase64: match[2], width, height };
  }

  private async bytes(file: WorkspaceFile): Promise<Uint8Array>
  {
    try {
      return await this.port.readWorkspaceFile(file.sha256);
    } catch {
      throw new Error(`${file.name} is not on this computer; add the file again.`);
    }
  }

  private async vector(file: WorkspaceFile, bytes: Uint8Array): Promise<PreparedWorkspaceFile>
  {
    if (this.vectors === null) {
      throw new Error(`${file.name} is an SVG; SVG files cannot be read here.`);
    }

    let prepared;

    try {
      prepared = await this.vectors.prepareVector(file.name, bytes);
    } catch {
      throw new Error(`${file.name} could not be read as an SVG.`);
    }

    const truncated = prepared.svg.length > WORKSPACE_FILE_READING.maxSvgChars;
    const svg = truncated ? prepared.svg.slice(0, WORKSPACE_FILE_READING.maxSvgChars) : prepared.svg;

    return { kind: "vector", svg, truncated, mediaType: prepared.mediaType, dataBase64: prepared.dataBase64, width: prepared.width, height: prepared.height };
  }

  private static async document(file: WorkspaceFile, bytes: Uint8Array): Promise<PreparedWorkspaceFile>
  {
    let text: string;

    try {
      text = await DocumentTextExtractor.extract(bytes, file.mediaType, { maxPages: WORKSPACE_FILE_READING.maxPages, maxChars: WORKSPACE_FILE_READING.maxChars });
    } catch {
      throw new Error(`${file.name} could not be read as text.`);
    }

    if (text.trim().length === 0) {
      throw new Error(`${file.name} has no text to read (a scanned PDF holds pictures only).`);
    }

    return { kind: "document", parts: WorkspaceFileReader.parts(text.slice(0, WORKSPACE_FILE_READING.maxChars)) };
  }

  private static parts(text: string): readonly string[]
  {
    const parts: string[] = [];
    let start = 0;

    while (start < text.length) {
      let end = Math.min(text.length, start + WORKSPACE_FILE_READING.partChars);
      const lineBreak = text.lastIndexOf("\n", end);

      if (end < text.length && lineBreak > start + WORKSPACE_FILE_READING.partChars / 2) {
        end = lineBreak + 1;
      }

      parts.push(text.slice(start, end));
      start = end;
    }

    return parts;
  }
}
