import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { OpenProjectFileState } from "@/Views/Layouts/Shell/Interfaces/EditorSessionTransition";

export interface ProjectSwitcherProps
{
  readonly service: HomeService;
  readonly onProjectFileOpened: (outcome: OpenProjectFileState) => void;
  readonly onOpenProjectSettings: () => void;
  readonly onCloseProject: () => void;
}
