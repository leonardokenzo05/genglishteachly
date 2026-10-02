import { useEffect, useMemo, useState, type ReactNode } from "react";

import {
  applyTheme,
  getInitialTheme,
  getStoredOrPreferredTheme,
  THEME_STORAGE_KEY,
  ThemeContext,
  type ThemeContextValue,
} from "@/lib/theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState(() => getInitialTheme());

  useEffect(() => {
    setThemeState(getStoredOrPreferredTheme());
  }, []);

  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === "dark",
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((current) => (current === "dark" ? "light" : "dark")),
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
