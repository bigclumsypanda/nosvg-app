export class ProjectAgentResourceId
{
  static create(): string
  {
    return crypto.randomUUID();
  }

  static duplicateName(name: string, taken: ReadonlySet<string>): string
  {
    for (let index = 2; index < 1000; index += 1) {
      const candidate = `${name}-copy${index === 2 ? "" : `-${index}`}`;

      if (!taken.has(candidate)) {
        return candidate;
      }
    }

    return `${name}-copy-${crypto.randomUUID().slice(0, 8)}`;
  }
}
