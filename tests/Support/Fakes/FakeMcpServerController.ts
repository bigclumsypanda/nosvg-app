import type { PreferenceRepository } from "@/Application/Persistence/Interfaces/PreferenceRepository";
import type { McpServerHostPort } from "@/Application/Ports/Interfaces/McpServerHostPort";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { McpServerToolSetProvider } from "@/Views/Models/Chat/McpServer/McpServerToolSetProvider";

export function memoryPreferenceRepository(): PreferenceRepository
{
  const rows = new Map<string, string>();

  return {
    get: (key) => Promise.resolve(rows.get(key) ?? null),
    set: (key, value) => {
      rows.set(key, value);

      return Promise.resolve();
    },
    remove: (key) => {
      rows.delete(key);

      return Promise.resolve();
    },
    list: () => Promise.resolve([...rows].map(([key, value]) => ({ key, value, updatedAt: "" }))),
  };
}

export function fakeMcpServerController(host: McpServerHostPort & MockNativeBridge = new MockNativeBridge()): McpServerController
{
  return new McpServerController({
    host,
    preferences: PreferencesServiceFactory.create(memoryPreferenceRepository()),
    toolSets: new McpServerToolSetProvider({ renderer: host, getSession: () => null, getSelectedLayerIds: () => [], getScopedRunContext: () => null }),
    onAgentFocus: () => undefined,
  });
}
