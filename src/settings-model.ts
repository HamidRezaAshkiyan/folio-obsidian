export type DirectionMode = "auto" | "ltr" | "rtl";

export interface FolioSettings {
  dailyNotesFolder: string;
  spacesFolder: string;
  reviewsFolder: string;
  futureLogPath: string;
  defaultPage: number;
  directionMode: DirectionMode;
  enableReadingView: boolean;
  enableLivePreview: boolean;
  showPaperBadges: boolean;
  autoUpdateMonthlyIndex: boolean;
}

export const DEFAULT_SETTINGS: FolioSettings = {
  dailyNotesFolder: "Daily Notes",
  spacesFolder: "Spaces",
  reviewsFolder: "Reviews",
  futureLogPath: "Future Log.md",
  defaultPage: 1,
  directionMode: "auto",
  enableReadingView: true,
  enableLivePreview: true,
  showPaperBadges: true,
  autoUpdateMonthlyIndex: true,
};

export function isSettingsKey(key: string): key is keyof FolioSettings {
  return Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key) === true;
}

/** Persisted settings and declarative control input are both untrusted data. */
export function normalizeFolioSettings(raw: unknown): FolioSettings {
  const data = (raw !== null && typeof raw === "object" && !Array.isArray(raw))
    ? raw as Record<string, unknown> : {};
  const path = (key: "dailyNotesFolder" | "spacesFolder" | "reviewsFolder" | "futureLogPath") => {
    const value = data[key];
    return typeof value === "string" && value.trim() ? value.trim() : DEFAULT_SETTINGS[key];
  };
  const enabled = (key: "enableReadingView" | "enableLivePreview" | "showPaperBadges" | "autoUpdateMonthlyIndex") => {
    const value = data[key];
    return typeof value === "boolean" ? value : DEFAULT_SETTINGS[key];
  };
  const page = data.defaultPage;
  const direction = data.directionMode;
  return {
    dailyNotesFolder: path("dailyNotesFolder"),
    spacesFolder: path("spacesFolder"),
    reviewsFolder: path("reviewsFolder"),
    futureLogPath: path("futureLogPath"),
    defaultPage: typeof page === "number" && Number.isSafeInteger(page) && page > 0
      ? page : DEFAULT_SETTINGS.defaultPage,
    directionMode: direction === "rtl" || direction === "ltr" || direction === "auto"
      ? direction : DEFAULT_SETTINGS.directionMode,
    enableReadingView: enabled("enableReadingView"),
    enableLivePreview: enabled("enableLivePreview"),
    showPaperBadges: enabled("showPaperBadges"),
    autoUpdateMonthlyIndex: enabled("autoUpdateMonthlyIndex"),
  };
}
