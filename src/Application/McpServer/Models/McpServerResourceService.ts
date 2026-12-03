import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import { SvgSanitizer } from "@/Application/Documents/Sanitize/SvgSanitizer";
import type { McpServerHostReply } from "@/Application/Ports/Types/McpServerHostReply";
import type { McpServerHostRequest } from "@/Application/Ports/Types/McpServerHostRequest";
import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { MCP_PROJECT_FILE_RESOURCES } from "../Config/McpServerConfig";
import type { McpServerResourceServiceDependencies } from "../Interfaces/McpServerResourceServiceDependencies";
import { McpProjectFileLinks } from "./McpProjectFileLinks";

export class McpServerResourceService
{
  private readonly dependencies: McpServerResourceServiceDependencies;

  constructor(dependencies: McpServerResourceServiceDependencies)
  {
    this.dependencies = dependencies;
  }

  static handles(request: McpServerHostRequest): request is Extract<McpServerHostRequest, { kind: "listResources" | "listResourceTemplates" | "readResource" }>
  {
    return request.kind === "listResources" || request.kind === "listResourceTemplates" || request.kind === "readResource";
  }

  async handle(request: Extract<McpServerHostRequest, { kind: "listResources" | "listResourceTemplates" | "readResource" }>): Promise<McpServerHostReply>
  {
    try {
      switch (request.kind) {
        case "listResources":
          return { status: "ok", value: this.list(request.cursor) };

        case "listResourceTemplates":
          return { status: "ok", value: this.templates() };

        case "readResource":
          return { status: "ok", value: await this.read(request.uri) };

        default:
          return { status: "failed", message: "unknown resource request" };
      }
    } catch (error) {
      return { status: "failed", message: error instanceof Error ? error.message : "NoSVG could not read the resource" };
    }
  }

  private list(cursor: string | undefined): Record<string, unknown>
  {
    const files = this.files();
    const offset = Math.max(0, Number.parseInt(cursor ?? "0", 10) || 0);
    const page = files.slice(offset, offset + MCP_PROJECT_FILE_RESOURCES.pageSize);
    const next = offset + page.length;

    return {
      resources: page.map((file) => ({
        uri: McpProjectFileLinks.uri(file.id),
        name: file.name,
        title: file.name,
        mimeType: file.mediaType,
        size: file.sizeBytes,
        annotations: { lastModified: file.addedAt },
      })),
      ...(next < files.length ? { nextCursor: String(next) } : {}),
    };
  }

  private templates(): readonly Record<string, unknown>[]
  {
    if (this.dependencies.projectFiles() === null || !this.dependencies.isReadable()) {
      return [];
    }

    return [{ uriTemplate: MCP_PROJECT_FILE_RESOURCES.uriTemplate, name: "project-file", title: "Project file", description: "A file of the open NoSVG project, by the id list_project_files gives." }];
  }

  private async read(uri: string): Promise<Record<string, unknown>>
  {
    const project = this.dependencies.projectFiles();
    const id = McpProjectFileLinks.idOf(uri);
    const file = id === null ? undefined : this.files().find((candidate) => candidate.id === id);

    if (project === null || file === undefined) {
      return { notFound: `No project file at ${uri}. List them with resources/list or list_project_files.` };
    }

    if (file.sizeBytes > MCP_PROJECT_FILE_RESOURCES.readMaxBytes) {
      throw new Error(`${file.name} is over ${MCP_PROJECT_FILE_RESOURCES.readMaxBytes / (1024 * 1024)} MB; read a bounded version with read_project_file.`);
    }

    const bytes = await project.readBytes(file);

    return { contents: [McpServerResourceService.contents(uri, file, bytes)] };
  }

  private static contents(uri: string, file: WorkspaceFile, bytes: Uint8Array): Record<string, unknown>
  {
    const base = { uri, mimeType: file.mediaType };

    if (WorkspaceFiles.isVector(file)) {
      const sanitized = SvgSanitizer.sanitize(new TextDecoder().decode(bytes));

      if (sanitized.errors.length > 0) {
        throw new Error(`${file.name} is not an SVG NoSVG can read.`);
      }

      return { ...base, text: sanitized.svg };
    }

    if (WorkspaceFiles.typeOf(file)?.kind === "document" && file.mediaType !== "application/pdf") {
      return { ...base, text: new TextDecoder().decode(bytes) };
    }

    return { ...base, blob: DocumentReadEncoding.encodeBase64(bytes) };
  }

  private files(): readonly WorkspaceFile[]
  {
    const project = this.dependencies.projectFiles();

    return project === null || !this.dependencies.isReadable() ? [] : project.files();
  }
}
