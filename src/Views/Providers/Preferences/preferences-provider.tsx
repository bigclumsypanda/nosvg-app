import { type PreferencesProviderProps } from "./Interfaces/PreferencesProviderProps";
import { PreferencesContext } from "./preferences-context";

export function PreferencesProvider({ preferences, children }: PreferencesProviderProps)
{
  return <PreferencesContext.Provider value={preferences}>{children}</PreferencesContext.Provider>;
}
