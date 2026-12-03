// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { McpServiceFactory } from "@/Application/Mcp/Models/McpServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectAgentResourcesServiceFactory } from "@/Application/Projects/AgentResources/ProjectAgentResourcesServiceFactory";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { NewFrameSize } from "@/Domain/Project/Models/NewFrameSize";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { ProjectSettingsPage } from "@/Views/Containers/Projects/ProjectSettingsPage";
import { I18nInitializer } from "@/Views/Translations";

import { FakeMcpClientFactory } from "@test/Fakes/FakeMcpClientFactory";
import { FakeMcpSecretStore } from "@test/Fakes/FakeMcpSecretStore";

async function createSettingsFixture()
{
  const bridge = new MockNativeBridge({});
  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const service = HomeServiceFactory.create(bridge, persistence);
  const project = service.projectFiles.createProject("Icons");

  const accessor: ProjectFileAccessor = {
    get: () => {
      const coordinator = service.projectFiles.coordinator();

      if (coordinator === null) {
        throw new Error("no open project");
      }

      return coordinator.state;
    },
    update: (next, summary, scope) => {
      service.projectFiles.coordinator()?.commitMetadata(next, summary, scope);
    },
  };

  const resourcesService = ProjectAgentResourcesServiceFactory.create(accessor, service.agentLibrary);

  const mcpService = McpServiceFactory.create({
    repository: ProjectAgentResourcesServiceFactory.mcpRepository(service.agentLibrary, accessor),
    clientFactory: new FakeMcpClientFactory([]),
    secretStore: new FakeMcpSecretStore(),
  });

  const referenceLibrary = ProjectAgentResourcesServiceFactory.referenceLibrary(accessor);

  return { persistence, project, service, resourcesService, mcpService, referenceLibrary };
}

type SettingsFixture = Awaited<ReturnType<typeof createSettingsFixture>>;

function renderSettings(project: ProjectFile, data: SettingsFixture, onProjectChange: (project: ProjectFile) => void = () => undefined)
{
  return render(
    <ProjectSettingsPage
      projectFile={project}
      projectFiles={data.service.projectFiles}
      referenceLibrary={data.referenceLibrary}
      onProjectChange={onProjectChange}
    />,
  );
}

describe("Project settings", () => {
  it("validates the name before committing a rename", async () => {
    I18nInitializer.setup("en");
    const data = await createSettingsFixture();

    renderSettings(data.project, data);

    const nameInput = screen.getByLabelText("Project name");
    fireEvent.change(nameInput, { target: { value: "   " } });
    fireEvent.blur(nameInput);

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid project name.");
    data.service.dispose();
    await data.persistence.close();
  });

  it("renames the project file without changing its ProjectId", async () => {
    I18nInitializer.setup("en");
    const data = await createSettingsFixture();
    let updatedProject = data.project;

    renderSettings(data.project, data, (nextProject) => {
      updatedProject = nextProject;
    });

    const nameInput = screen.getByLabelText("Project name");
    fireEvent.change(nameInput, { target: { value: "House Icons" } });
    fireEvent.keyDown(nameInput, { key: "Enter" });
    fireEvent.blur(nameInput);

    await waitFor(() => expect(updatedProject.name).toBe("House Icons"));
    expect(updatedProject.id).toBe(data.project.id);
    data.service.dispose();
    await data.persistence.close();
  });

  it("stores the size new frames start with", async () => {
    I18nInitializer.setup("en");
    const data = await createSettingsFixture();
    let updatedProject = data.project;

    renderSettings(data.project, data, (nextProject) => {
      updatedProject = nextProject;
    });

    const section = screen.getByTestId("project-new-frame-size");
    const width = within(section).getByLabelText("Width");
    expect(width).toHaveValue(800);

    fireEvent.change(width, { target: { value: "1920" } });
    fireEvent.blur(width);

    await waitFor(() => expect(NewFrameSize.of(updatedProject)).toEqual({ width: 1920, height: 600 }));

    fireEvent.change(width, { target: { value: "4" } });
    fireEvent.blur(width);

    expect(within(section).getByRole("alert")).toHaveTextContent("Enter whole pixels between 8 and 16384.");
    data.service.dispose();
    await data.persistence.close();
  });
});
