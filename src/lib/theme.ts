export type AppTheme = "light" | "dark" | "midnight" | "emerald" | "violet";

export const THEME_OPTIONS: { id: AppTheme; label: string }[] = [
  { id: "light", label: "Light Paper" },
  { id: "dark", label: "Dark" },
  { id: "midnight", label: "Midnight" },
  { id: "emerald", label: "Emerald" },
  { id: "violet", label: "Violet" },
];

const THEME_KEY = "eparts-theme-v1";

export function getSavedTheme(): AppTheme {
  if (typeof window === "undefined") return "light";
  const val = localStorage.getItem(THEME_KEY) as AppTheme | null;
  return val && THEME_OPTIONS.some((t) => t.id === val) ? val : "light";
}

export function applyTheme(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  if (theme === "dark" || theme === "midnight" || theme === "emerald" || theme === "violet") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}
