// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { McpServiceFactory } from "@/Application/Mcp/Models/McpServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectAgentResourcesServiceFactory } from "@/Application/Projects/AgentResources/ProjectAgentResourcesServiceFactory";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { ProjectAgentPage } from "@/Views/Containers/Projects/ProjectAgentPage";
import { I18nInitializer } from "@/Views/Translations";

import { FakeMcpClientFactory } from "@test/Fakes/FakeMcpClientFactory";
import { FakeMcpSecretStore } from "@test/Fakes/FakeMcpSecretStore";

async function fixture()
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

type Fixture = Awaited<ReturnType<typeof fixture>>;

function renderPanel(data: Fixture)
{
  return render(<ProjectAgentPage projectId={data.project.id} resourcesService={data.resourcesService} mcpService={data.mcpService} />);
}

function skillEditor(): HTMLElement
{
  return screen.getByTestId("skill-editor");
}

describe("Project agent resource sections", () => {
  it("stores a skill in the project file without touching the filesystem", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    fireEvent.click(screen.getByRole("button", { name: "New skill" }));

    fireEvent.change(within(skillEditor()).getByLabelText("Name"), { target: { value: "icon-design" } });

    fireEvent.change(within(skillEditor()).getByLabelText("Description"), {
      target: { value: "Creates icons." },
    });

    fireEvent.change(within(skillEditor()).getByLabelText("Instructions"), {
      target: { value: "Draw a rectangle." },
    });

    fireEvent.click(screen.getByTestId("skill-save"));

    await waitFor(() => expect(screen.getByText("icon-design")).toBeInTheDocument());

    await expect(data.resourcesService.loadSkill(data.project.id, "icon-design")).resolves.toMatchObject({
      body: "Draw a rectangle.",
      description: "Creates icons.",
    });

    data.service.dispose();
    await data.persistence.close();
  });

  it("validates a bad skill name before persisting", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    fireEvent.click(screen.getByRole("button", { name: "New skill" }));
    fireEvent.change(within(skillEditor()).getByLabelText("Name"), { target: { value: "Bad Name" } });
    fireEvent.change(within(skillEditor()).getByLabelText("Description"), { target: { value: "d" } });

    expect(screen.getByTestId("skill-issues-name")).toHaveTextContent("Use lowercase letters, digits and hyphens only.");
    fireEvent.click(screen.getByTestId("skill-save"));
    expect(within(skillEditor()).getByLabelText("Name")).toHaveFocus();
    await expect(data.resourcesService.listSkills(data.project.id)).resolves.toHaveLength(0);

    data.service.dispose();
    await data.persistence.close();
  });

  it("keeps a fresh skill form calm until a field is left or save is pressed", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    fireEvent.click(screen.getByRole("button", { name: "New skill" }));
    expect(within(skillEditor()).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(skillEditor()).getByLabelText("Name")).not.toHaveAttribute("aria-invalid");

    fireEvent.blur(within(skillEditor()).getByLabelText("Name"));
    expect(screen.getByTestId("skill-issues-name")).toHaveTextContent("Enter a skill name.");
    expect(screen.queryByTestId("skill-issues-description")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("skill-save"));
    expect(screen.getByTestId("skill-issues-description")).toHaveTextContent("Enter a description.");
    expect(within(skillEditor()).getByLabelText("Name")).toHaveFocus();
    await expect(data.resourcesService.listSkills(data.project.id)).resolves.toHaveLength(0);

    data.service.dispose();
    await data.persistence.close();
  });

  it("persists project instructions and reloads them", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    const instructions = within(screen.getByTestId("project-instructions-section")).getByLabelText("Instructions");
    await waitFor(() => expect(instructions).not.toBeDisabled());

    fireEvent.change(instructions, {
      target: { value: "Always use a 24px grid." },
    });

    fireEvent.click(screen.getByTestId("instructions-save"));

    await waitFor(() => expect(screen.getByText("Project instructions saved.")).toBeInTheDocument());

    await expect(data.resourcesService.loadInstructions(data.project.id)).resolves.toMatchObject({
      markdown: "Always use a 24px grid.",
      enabled: true,
    });

    data.service.dispose();
    await data.persistence.close();
  });

  it("enables, disables and duplicates skills", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();

    await data.resourcesService.saveSkill(data.project.id, {
      name: "icon-design",
      description: "Creates icons.",
      body: "Body.",
      enabled: true,
      resources: [],
    });

    renderPanel(data);

    await waitFor(() => expect(screen.getByText("icon-design")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("switch", { name: "Use skill icon-design in this project" }));

    await waitFor(async () => {
      const skills = await data.resourcesService.listSkills(data.project.id);
      expect(skills[0]?.enabled).toBe(false);
    });

    fireEvent.click(screen.getByRole("button", { name: "Duplicate skill" }));

    await waitFor(async () => {
      const skills = await data.resourcesService.listSkills(data.project.id);
      expect(skills).toHaveLength(2);
    });

    data.service.dispose();
    await data.persistence.close();
  });

  it("shows virtual runtime diagnostics", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();

    await data.resourcesService.saveInstructions({
      projectId: data.project.id,
      markdown: "Context.",
      enabled: true,
    });

    await data.resourcesService.saveSkill(data.project.id, {
      name: "icon-design",
      description: "Creates icons.",
      body: "Body.",
      enabled: true,
      resources: [],
    });

    renderPanel(data);

    expect(screen.getByTestId("project-diagnostics-section")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("diagnostics-summary")).toHaveTextContent("1 of 1 enabled"));
    expect(screen.getByTestId("diagnostics-summary")).toHaveTextContent("Virtual skill tools available");

    data.service.dispose();
    await data.persistence.close();
  });

  it("stacks every agent section on one page", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.getByTestId("project-instructions-section")).toBeInTheDocument();
    expect(screen.getByTestId("project-skills-section")).toBeInTheDocument();
    expect(screen.getByTestId("project-mcp-section")).toBeInTheDocument();
    expect(screen.getByTestId("project-diagnostics-section")).toBeInTheDocument();

    data.service.dispose();
    await data.persistence.close();
  });

  it("toggles project instructions immediately without saving the draft", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    await data.resourcesService.saveInstructions({ projectId: data.project.id, markdown: "Saved.", enabled: true });
    renderPanel(data);

    const section = screen.getByTestId("project-instructions-section");
    const instructions = within(section).getByLabelText("Instructions");
    await waitFor(() => expect(instructions).toHaveValue("Saved."));
    fireEvent.change(instructions, { target: { value: "Unsaved draft." } });
    fireEvent.click(within(section).getByRole("switch", { name: "Enable project instructions" }));

    await waitFor(async () => {
      await expect(data.resourcesService.loadInstructions(data.project.id)).resolves.toMatchObject({ markdown: "Saved.", enabled: false });
    });

    expect(instructions).toHaveValue("Unsaved draft.");

    data.service.dispose();
    await data.persistence.close();
  });

  it("starts a new project's skill library off and switches it on like references", async () => {
    I18nInitializer.setup("en");
    const data = await fixture();
    renderPanel(data);

    const section = screen.getByTestId("project-skills-section");
    const toggle = within(section).getByRole("switch", { name: "Enable skills" });
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(within(section).getByText(/Off: the agent and MCP clients get no skill tools/u)).toBeInTheDocument();

    fireEvent.click(toggle);

    await waitFor(async () => {
      await expect(data.resourcesService.isSkillsEnabled(data.project.id)).resolves.toBe(true);
    });

    expect(within(section).getByText(/On: the agent and MCP clients see enabled skills/u)).toBeInTheDocument();

    data.service.dispose();
    await data.persistence.close();
  });
});
