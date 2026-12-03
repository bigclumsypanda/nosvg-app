import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { McpOpenProject } from "@/Application/McpServer/Interfaces/McpOpenProject";
import type { McpProjectLifecycle } from "@/Application/McpServer/Interfaces/McpProjectLifecycle";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export class McpProjectLifecycleAdapter implements McpProjectLifecycle
{
  private readonly home: HomeService;
  private readonly port: Pick<ProjectFilePort, "grantAssistantProjectPath">;
  private readonly show: (opened: { readonly project: ProjectFile; readonly path: string | null }) => void;

  constructor(dependencies: {
    readonly home: HomeService;
    readonly port: Pick<ProjectFilePort, "grantAssistantProjectPath">;
    readonly show: (opened: { readonly project: ProjectFile; readonly path: string | null }) => void;
  })
  {
    this.home = dependencies.home;
    this.port = dependencies.port;
    this.show = dependencies.show;
  }

  current(): McpOpenProject | null
  {
    const files = this.home.projectFiles;
    const project = files.current();

    if (project === null) {
      return null;
    }

    const path = files.canonicalPath();

    return {
      name: project.name,
      path,
      unsaved: files.revision !== files.persistedRevision,
      status: files.persistenceStatus(),
      savedAt: path === null ? null : this.home.saves.lastSaved(path),
    };
  }

  recent(): readonly { readonly name: string; readonly path: string }[]
  {
    return this.home.index.snapshot.recents.filter((entry) => !entry.isMissing).map((entry) => ({ name: entry.title, path: entry.filePath }));
  }

  admit(path: string, purpose: "open" | "save"): Promise<{ readonly path: string; readonly exists: boolean }>
  {
    return this.port.grantAssistantProjectPath(path, purpose);
  }

  async open(path: string): Promise<void>
  {
    this.show(await this.home.openProjectFile(path));
  }

  async create(name: string): Promise<void>
  {
    this.show(await this.home.createProjectFile(name));
  }

  async save(): Promise<string>
  {
    return (await this.home.projectFiles.saveProject()).path;
  }

  async saveAs(path: string): Promise<string>
  {
    const saved = await this.home.projectFiles.saveProjectAs({ path });

    if (saved === null) {
      throw new Error("NoSVG did not save the project.");
    }

    return saved.path;
  }
}
