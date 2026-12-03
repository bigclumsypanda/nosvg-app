import { createContext } from "react";

import type { ChatFilePictures } from "./Interfaces/ChatFilePictures";

export const ChatFilePicturesContext = createContext<ChatFilePictures | null>(null);
