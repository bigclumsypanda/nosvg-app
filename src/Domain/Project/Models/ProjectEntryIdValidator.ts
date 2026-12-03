import { PROJECT_ENTRY_ID_PATTERN } from "../Config/ProjectLimits";

// Ids appear in `frames/<frame-id>/…` entry names, so they must stay entry-safe (no traversal).
export class ProjectEntryIdValidator
{
  static isValid(id: string): boolean
  {
    return PROJECT_ENTRY_ID_PATTERN.test(id);
  }

  static assertValid(id: string, location: string): void
  {
    if (!ProjectEntryIdValidator.isValid(id)) {
      throw new Error(`${location} has an invalid id '${id}'`);
    }
  }
}
