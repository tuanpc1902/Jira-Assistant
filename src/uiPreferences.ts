export type UIPreferences = {
  version: 1;
  sidebar: "detail" | "icon";
  zoom: number;
  density: "comfortable" | "compact";
  contentWidth: "full" | "contained";
  reduceMotion: boolean;
};

export const UI_PREFERENCES_KEY = "ja-ui-preferences-v1";
export const defaultUIPreferences: UIPreferences = {
  version: 1,
  sidebar: "detail",
  zoom: 100,
  density: "comfortable",
  contentWidth: "full",
  reduceMotion: false,
};

export function normalizeUIPreferences(value: unknown): UIPreferences {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { ...defaultUIPreferences };
  const saved = value as Record<string, unknown>;
  if (saved.version !== 1) return { ...defaultUIPreferences };
  return {
    version: 1,
    sidebar: saved.sidebar === "icon" ? "icon" : "detail",
    zoom:
      typeof saved.zoom === "number" && Number.isFinite(saved.zoom)
        ? Math.min(150, Math.max(75, Math.round(saved.zoom / 5) * 5))
        : 100,
    density: saved.density === "compact" ? "compact" : "comfortable",
    contentWidth: saved.contentWidth === "contained" ? "contained" : "full",
    reduceMotion: saved.reduceMotion === true,
  };
}

export function parseUIPreferences(raw: string | null): UIPreferences {
  try {
    return normalizeUIPreferences(JSON.parse(raw || "null"));
  } catch {
    return { ...defaultUIPreferences };
  }
}
