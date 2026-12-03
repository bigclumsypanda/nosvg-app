import { createContext } from "react";

import type { PackTreeNodeActions } from "./Interfaces/PackTreeNodeActions";

export const PackTreeNodeActionsContext = createContext<PackTreeNodeActions | null>(null);
