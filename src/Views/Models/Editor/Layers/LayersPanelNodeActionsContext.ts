import { createContext } from "react";

import type { LayersPanelNodeActions } from "./Interfaces/LayersPanelNodeActions";

export const LayersPanelNodeActionsContext = createContext<LayersPanelNodeActions | null>(null);
