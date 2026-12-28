import { browserStorage } from "@repo/ui/lib/browserStorage";
import { SETTINGS_STORAGE_KEY } from "../../../lib/i18n";
import type { StateCreator } from "zustand";
import type { AppSettings, SettingsPageState } from "./settingsPageStore";

export interface SettingsPageMetaSlice {
  saved: boolean;
  updateSection: <K extends keyof AppSettings>(section: K, patch: Partial<AppSettings[K]>) => void;
  save: () => void;
  resetSaved: () => void;
}

export const createSettingsPageMetaSlice: StateCreator<
  SettingsPageState,
  [],
  [],
  SettingsPageMetaSlice
> = (set, get) => ({
  saved: false,

  updateSection: (section, patch) =>
    set((state) => ({
      saved: false,
      [section]: { ...state[section], ...patch },
    })),

  save: () => {
    const { language } = get();
    const saved = browserStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ language } satisfies AppSettings),
    );
    set({ saved });
  },

  resetSaved: () => set({ saved: false }),
});
