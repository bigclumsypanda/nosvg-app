import type { McpServiceFactoryOptions } from "../Interfaces/McpServiceFactoryOptions";
import type { ProjectMcpService as ProjectMcpServiceContract } from "../Interfaces/ProjectMcpService";
import { ProjectMcpService } from "./ProjectMcpService";

export class McpServiceFactory
{
  static create(options: McpServiceFactoryOptions): ProjectMcpServiceContract
  {
    const clock = {
      ...(options.now === undefined ? {} : { now: options.now }),
      ...(options.newId === undefined ? {} : { newId: options.newId }),
    };

    return new ProjectMcpService({
      repository: options.repository,
      secretStore: options.secretStore,
      clientFactory: options.clientFactory,
      ...clock,
    });
  }
}
