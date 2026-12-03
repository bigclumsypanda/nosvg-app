import type { ProjectId } from "../Types/ProjectId";

export class ProjectIdFactory
{
  static create(): ProjectId
  {
    return crypto.randomUUID() as ProjectId;
  }
}
