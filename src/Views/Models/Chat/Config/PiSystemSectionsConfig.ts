// A section name is part of persisted conversations (updates replace sections by name): never rename one.
export const PI_SYSTEM_SECTIONS = {
  instructions: "nosvg-instructions",
  packScope: "pack-rules",
  projectFiles: "project-files",
  chatAttachments: "chat-attachments",
  project: "project-instructions",
  skills: "skills",
  references: "references",
  experiments: "experiments",
  inquiry: "asking-the-user",
} as const;
