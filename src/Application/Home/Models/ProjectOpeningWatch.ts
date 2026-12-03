import { PROJECT_OPENING_GRACE_MS } from "../Config/ProjectOpeningConfig";

export class ProjectOpeningWatch
{
  private reading = 0;
  private lastRead = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now())
  {
    this.now = now;
  }

  async track<T>(open: () => Promise<T>): Promise<T>
  {
    this.reading += 1;

    try {
      return await open();
    } finally {
      this.reading -= 1;
      this.lastRead = this.now();
    }
  }

  isOpening(readProjectId: string | null, shownProjectId: string | null): boolean
  {
    if (this.reading > 0) {
      return true;
    }

    return readProjectId !== null && readProjectId !== shownProjectId && this.now() - this.lastRead < PROJECT_OPENING_GRACE_MS;
  }
}
