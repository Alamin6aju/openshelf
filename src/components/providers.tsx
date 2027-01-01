"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

type Locale = "en" | "bn";
type Preferences = { locale: Locale; setLocale: (locale: Locale) => void };
const PreferencesContext = createContext<Preferences>({
  locale: "en",
  setLocale: () => undefined,
});

function subscribeLocale(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("openshelf-locale-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("openshelf-locale-change", callback);
  };
}

function getLocale(): Locale {
  return localStorage.getItem("openshelf-locale") === "bn" ? "bn" : "en";
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("openshelf-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("openshelf-theme-change", callback);
  };
}

function getTheme() {
  return document.documentElement.dataset.theme === "dark";
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore<Locale>(subscribeLocale, getLocale, () => "en");
  const dark = useSyncExternalStore(subscribeTheme, getTheme, () => false);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  const value = useMemo(
    () => ({
      locale,
      setLocale: (nextLocale: Locale) => {
        localStorage.setItem("openshelf-locale", nextLocale);
        window.dispatchEvent(new Event("openshelf-locale-change"));
      },
    }),
    [locale],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  return useContext(PreferencesContext);
}

export function useDarkMode() {
  return useSyncExternalStore(subscribeTheme, getTheme, () => false);
}
