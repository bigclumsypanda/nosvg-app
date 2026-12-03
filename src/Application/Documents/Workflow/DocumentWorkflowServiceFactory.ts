import { SvgExportServiceFactory } from "@/Application/Documents/Export/SvgExportServiceFactory";
import { SvgImportServiceFactory } from "@/Application/Documents/Import/SvgImportServiceFactory";
import type { DocumentStoreService } from "@/Application/Documents/Interfaces/DocumentStoreService";
import type { DocumentWorkflowDependencies } from "@/Application/Documents/Interfaces/DocumentWorkflowDependencies";
import type { DocumentWorkflowService } from "@/Application/Documents/Interfaces/DocumentWorkflowService";
import type { SvgImportRequest } from "@/Application/Documents/Interfaces/SvgImportRequest";
import type { SvgImportSummary } from "@/Application/Documents/Interfaces/SvgImportSummary";
import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import { DocumentRecoverySinkFactory } from "@/Application/Persistence/Recovery/DocumentRecoverySinkFactory";
import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileIndexPayload } from "@/Application/Projects/ProjectFiles/Models/ProjectFileIndexPayload";
import { ProjectFrameSessionFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFrameSessionFactory";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import { FileDropClassifier } from "../FileDrop/FileDropClassifier";
import { DocumentDropHandler } from "./DocumentDropHandler";
import { DocumentExportTransferFactory } from "./DocumentExportTransferFactory";
import { DocumentManifestFactory } from "./DocumentManifestFactory";
import { DocumentPathService } from "./DocumentPathService";
import { EmptyProjectError } from "./EmptyProjectError";
import { FrameSvgImportWorkflow } from "./FrameSvgImportWorkflow";
import { SvgImportError } from "./SvgImportError";
import { UnsupportedFileTypeError } from "./UnsupportedFileTypeError";

export class DocumentWorkflowServiceFactory
{
  static create(dependencies: DocumentWorkflowDependencies): DocumentWorkflowService
  {
    const sessionsByPath = new Map<string, EditorSession>();
    const openingByPath = new Map<string, Promise<EditorSession>>();

    function firstFrameId(project: ProjectFile): FrameId
    {
      const ordered = project.packs[0]?.frameOrder[0] ?? project.frames[0]?.id;

      if (ordered === undefined) {
        throw new EmptyProjectError();
      }

      return ordered;
    }

    function frameSession(
      project: ProjectFile,
      frameId: FrameId,
      path: string | null,
      importSummary?: SvgImportSummary,
      navigationOverride?: { readonly id: string; readonly filePath: string; readonly fileName: string; readonly title: string }[],
    ): EditorSession
    {
      let createdSession: EditorSession | null = null;
      const navigation = navigationOverride ?? (path === null ? [] : DocumentPathService.buildNavigation(frameId, path, project.name));

      createdSession = ProjectFrameSessionFactory.create({
        service: dependencies.projectFiles,
        port: dependencies.bridge,
        frameId,
        path,
        navigation,
        ...(importSummary === undefined ? {} : { importSummary }),
        ...(dependencies.recovery === undefined ? {} : { recovery: dependencies.recovery }),
        indexSink: dependencies.indexSink,
        onDispose: () => {
          if (createdSession !== null) {
            removeSession(path, createdSession);
          }
        },
      });

      return createdSession;
    }

    function createStore(path: string | null): DocumentStoreService
    {
      const storeOptions: {
        readonly index: DocumentIndexSink;
        recovery?: ReturnType<typeof DocumentRecoverySinkFactory.create>;
      } = { index: dependencies.indexSink };

      if (dependencies.recovery !== undefined) {
        storeOptions.recovery = DocumentRecoverySinkFactory.create(dependencies.recovery);
      }

      return DocumentStoreServiceFactory.create(dependencies.bridge, {
        userSelectedFiles: path === null ? [] : [path],
        userSelectedDirectories: [],
        projectRoots: [],
      }, storeOptions);
    }

    const svgImporter = SvgImportServiceFactory.create({
      ingest: dependencies.ingest,
      renderer: dependencies.bridge,
    });

    const svgExporter = SvgExportServiceFactory.create({
      files: dependencies.bridge,
      ingest: dependencies.ingest,
      renderer: dependencies.bridge,
      ...(dependencies.layeredEncoders === undefined ? {} : { layeredEncoders: dependencies.layeredEncoders }),
    });

    async function readRegisteredSvg(path: string): Promise<SvgImportRequest>
    {
      let registered = path;

      if (dependencies.bridge.registerDroppedFile !== undefined) {
        registered = (await dependencies.bridge.registerDroppedFile(path, "svg")).path;
      }

      const content = await createStore(registered).readSvgDocument(registered);

      return { content, name: DocumentPathService.baseName(registered) };
    }

    const frameSvgImport = FrameSvgImportWorkflow.create({ ...dependencies, readSvgPath: readRegisteredSvg });

    function removeSession(_path: string | null, session: EditorSession): void
    {
      for (const [registeredPath, registeredSession] of sessionsByPath) {
        if (registeredSession === session) {
          sessionsByPath.delete(registeredPath);
        }
      }
    }

    function existingSession(path: string): EditorSession | undefined
    {
      const normalized = DocumentPathService.normalizePath(path);
      const direct = sessionsByPath.get(normalized);

      if (direct !== undefined && !direct.disposed) {
        return direct;
      }

      for (const session of sessionsByPath.values()) {
        if (
          !session.disposed
          && session.path !== null
          && DocumentPathService.normalizePath(session.path) === normalized
        ) {
          return session;
        }
      }

      return undefined;
    }

    async function indexProjectFile(path: string, project: ProjectFile): Promise<void>
    {
      try {
        await dependencies.indexSink.onOpened?.(ProjectFileIndexPayload.openedDocument(path, project, firstFrameId(project)));
      } catch (error) {
        console.warn("[nosvg] project index update after open failed:", error instanceof Error ? error.message : String(error));
      }
    }

    async function openProjectFile(path: string, dropped = false): Promise<EditorSession>
    {
      const normalized = DocumentPathService.normalizePath(path);
      const existing = existingSession(path);

      if (existing !== undefined) {
        return existing;
      }

      const pending = openingByPath.get(normalized);

      if (pending !== undefined) {
        return pending;
      }

      const openPromise = (async (): Promise<EditorSession> => {
        await dependencies.persistence.init();

        if (dropped) {
          if (dependencies.bridge.registerDroppedFile === undefined) {
            throw new Error("dropped-file registration is unavailable");
          }

          await dependencies.bridge.registerDroppedFile(path, "nosvg");
        } else if (dependencies.bridge.registerKnownDocument !== undefined) {
          await dependencies.bridge.registerKnownDocument(path);
        }

        const project = await dependencies.projectFiles.openProject(path);
        const frameId = firstFrameId(project);
        const session = frameSession(project, frameId, path);
        sessionsByPath.set(normalized, session);
        await indexProjectFile(path, project);

        return session;
      })();

      openingByPath.set(normalized, openPromise);

      try {
        return await openPromise;
      } finally {
        openingByPath.delete(normalized);
      }
    }

    function stageUnsavedProject(
      project: ProjectFile,
      importSummary?: SvgImportSummary,
      navigation?: { readonly id: string; readonly filePath: string; readonly fileName: string; readonly title: string }[],
    ): EditorSession
    {
      const staged = dependencies.projectFiles.stageProject(project);

      return frameSession(staged, firstFrameId(staged), null, importSummary, navigation);
    }

    function projectWithFrameContent(base: ProjectFile, content: {
      readonly manifest: ProjectFile["frames"][number]["content"]["manifest"];
      readonly artwork: string;
      readonly preview: Uint8Array | null;
      readonly references: Readonly<Record<string, Uint8Array>>;
    }, frameName: string): ProjectFile
    {
      const frameId = firstFrameId(base);

      return {
        ...base,
        frames: base.frames.map((frame) => {
          if (frame.id !== frameId) {
            return frame;
          }

          return {
            ...frame,
            name: frameName,
            content: {
              manifest: { ...content.manifest, document: { ...content.manifest.document, uuid: frameId, name: frameName } },
              artwork: content.artwork,
              preview: content.preview,
              references: content.references,
            },
          };
        }),
      };
    }

    async function importSanitizedSvg(svg: string, name: string): Promise<EditorSession>
    {
      const imported = await svgImporter.importSvg({ content: svg, name });

      if (imported.status === "rejected") {
        throw new SvgImportError(imported.errors.map((error) => error.message).join("; "), imported.warnings);
      }

      const base = ProjectFileFactory.create({ name, frameName: name });

      const project = projectWithFrameContent(base, {
        manifest: imported.manifest,
        artwork: imported.artwork,
        preview: imported.preview,
        references: imported.references,
      }, name);

      return stageUnsavedProject(project, imported.summary);
    }

    const workflow: DocumentWorkflowService = {
      createNewDocument(settings)
      {
        DocumentManifestFactory.assertCanvasSettings(settings);
        const name = settings.name?.trim() || settings.defaultName?.trim() || "Untitled asset";

        const project = ProjectFileFactory.create({
          name,
          frameName: name,
          frameWidth: settings.width,
          frameHeight: settings.height,
        });

        return stageUnsavedProject(project);
      },

      async pickAndOpenDocument()
      {
        const picked = await dependencies.bridge.pickOpenDocument();

        if (picked === null) {
          return null;
        }

        const classification = FileDropClassifier.classifyMany([
          { path: picked.path, name: DocumentPathService.baseName(picked.path) },
        ])[0];

        if (classification === undefined || classification.classification === "unsupported") {
          throw new UnsupportedFileTypeError();
        }

        if (classification.classification === "svg") {
          return workflow.importSvgPath(picked.path);
        }

        return openProjectFile(picked.path);
      },

      openDocumentPath(path)
      {
        return openProjectFile(path);
      },

      openProjectFile(path)
      {
        return openProjectFile(path);
      },

      async openProjectFileForFrame(project, frameId, path)
      {
        await dependencies.persistence.init();
        const staged = dependencies.projectFiles.current();

        if (staged === null || staged.id !== project.id) {
          dependencies.projectFiles.stageProject(project);
        }

        const session = frameSession(dependencies.projectFiles.current() ?? project, frameId, path);

        if (path !== null) {
          sessionsByPath.set(DocumentPathService.normalizePath(path), session);
          await indexProjectFile(path, dependencies.projectFiles.current() ?? project);
        }

        return session;
      },

      async importSvgPath(path)
      {
        const source = await readRegisteredSvg(path);

        return importSanitizedSvg(source.content, source.name);
      },

      importSvgContent(content, name)
      {
        return importSanitizedSvg(content, name);
      },

      async importSvgAsFrame(content, name, packId)
      {
        const imported = await svgImporter.importSvg({ content, name });

        if (imported.status === "rejected") {
          throw new SvgImportError(imported.errors.map((error) => error.message).join("; "), imported.warnings);
        }

        const coordinator = dependencies.projectFiles.coordinator();

        if (coordinator === null) {
          throw new Error("no open project for frame import");
        }

        const state = coordinator.state;
        const targetPack = packId !== undefined ? state.packs.find((pack) => (pack.id as string) === packId) : state.packs[0];

        if (targetPack === undefined) {
          throw new Error("open project has no pack for frame import");
        }

        const outcome = FrameCrudService.createFrameWithContent(coordinator, {
          packId: targetPack.id,
          name,
        }, {
          manifest: imported.manifest,
          artwork: imported.artwork,
          preview: imported.preview,
          references: imported.references,
        });

        if (outcome.frameId === null) {
          throw new Error("frame import did not produce a frame");
        }

        return { frameId: outcome.frameId, packId: targetPack.id };
      },

      async importSvgPathAsFrame(path, packId)
      {
        const source = await readRegisteredSvg(path);

        return workflow.importSvgAsFrame(source.content, source.name, packId);
      },

      ...frameSvgImport,

      handleDrop({ inputs, target, currentSession })
      {
        return DocumentDropHandler.handle({ inputs, target, currentSession }, {
          importSvgContent: (content, name) => workflow.importSvgContent(content, name),
          importSvgPath: (path) => workflow.importSvgPath(path),
          importSvgContentAsFrame: (content, name) => workflow.importSvgAsFrame(content, name),
          importSvgPathAsFrame: (path) => workflow.importSvgPathAsFrame(path),
          hasOpenProject: () => dependencies.projectFiles.current() !== null,
          openDroppedPath: (path) => openProjectFile(path, true),
          findOpenSession: (path) => sessionsByPath.get(DocumentPathService.normalizePath(path)),
        });
      },

      currentProject()
      {
        return dependencies.projectFiles.current();
      },

      ...DocumentExportTransferFactory.create({
        bridge: dependencies.bridge,
        svgExporter,
      }),
    };

    return workflow;
  }
}
