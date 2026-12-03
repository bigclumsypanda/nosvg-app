import { createContext } from "react";

import type { ChatReferenceImageResolver } from "../Types/ChatReferenceImageResolver";

export const ChatReferenceImageContext = createContext<ChatReferenceImageResolver | null>(null);
