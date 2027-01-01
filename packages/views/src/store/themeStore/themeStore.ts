import { createContext, useContext } from "react";
import { createStore, type StoreApi } from "zustand";
import { persist } from "zustand/middleware";

export type ThemePreference = "light" | "dark" | "system";
export type ThemeSkin = "default" | "pixel";

export const DEFAULT_THEME_SKIN: ThemeSkin = "default";

export const isThemeSkin = (value: unknown): value is ThemeSkin =>
  value === "default" || value === "pixel";

export interface ThemeState {
  preference: ThemePreference;
  skin: ThemeSkin;
  setPreference: (preference: ThemePreference) => void;
  setSkin: (skin: ThemeSkin) => void;
}

export type ThemeStore = StoreApi<ThemeState>;

export const createThemeStore = (): ThemeStore =>
  createStore<ThemeState>()(
    persist(
      (set) => ({
        preference: "system",
        skin: DEFAULT_THEME_SKIN,
        setPreference: (preference) => set({ preference }),
        setSkin: (skin) => set({ skin }),
      }),
      {
        name: "ordine.theme",
        merge: (persisted, current) => {
          const record =
            persisted && typeof persisted === "object"
              ? (persisted as Partial<ThemeState>)
              : undefined;

          return {
            ...current,
            ...(record?.preference ? { preference: record.preference } : {}),
            skin: isThemeSkin(record?.skin) ? record.skin : current.skin,
          };
        },
      },
    ),
  );

export const ThemeStoreContext = createContext<ThemeStore | null>(null);

export const useThemeStore = () => {
  const store = useContext(ThemeStoreContext);
  if (!store) throw new Error("useThemeStore must be used within ThemeStoreProvider");

  return store;
};
