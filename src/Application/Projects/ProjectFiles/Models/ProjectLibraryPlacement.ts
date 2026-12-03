import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";

export class ProjectLibraryPlacement
{
  private readonly reserve: (name: string) => Promise<string>;
  private pending: Promise<void> = Promise.resolve();

  constructor(reserve: (name: string) => Promise<string>)
  {
    this.reserve = reserve;
  }

  place(name: string, current: () => boolean, save: (path: string) => Promise<unknown>): void
  {
    this.pending = (async () => {
      try {
        const path = await this.reserve(name);

        if (current()) {
          await save(path);
        }
      } catch (error) {
        StructuredLoggerFactory.applicationLogger.error("project.library.place.failed", error);
      }
    })();
  }

  settled(): Promise<void>
  {
    return this.pending;
  }
}
