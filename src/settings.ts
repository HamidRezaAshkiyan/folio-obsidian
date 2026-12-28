import { PluginSettingTab } from "obsidian";
import type { App, SettingDefinitionItem } from "obsidian";
import type FolioPlugin from "./main";
import { DEFAULT_SETTINGS, isSettingsKey, normalizeFolioSettings } from "./settings-model";

export { DEFAULT_SETTINGS, normalizeFolioSettings } from "./settings-model";
export type { FolioSettings, DirectionMode } from "./settings-model";

export class FolioSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly host: FolioPlugin) {
    super(app, host);
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        type: "group",
        heading: "Vault paths",
        items: [
          {
            name: "Daily notes folder",
            desc: "Folder storing YYYY-MM-DD.md daily logs and monthly index files.",
            control: { type: "text", key: "dailyNotesFolder", placeholder: DEFAULT_SETTINGS.dailyNotesFolder },
          },
          {
            name: "Spaces folder",
            desc: "Folder storing Folio collection spaces (e.g. studio-work.md).",
            control: { type: "text", key: "spacesFolder", placeholder: DEFAULT_SETTINGS.spacesFolder },
          },
          {
            name: "Future log path",
            desc: "Path to the future log Markdown file.",
            control: { type: "text", key: "futureLogPath", placeholder: DEFAULT_SETTINGS.futureLogPath },
          },
        ],
      },
      {
        type: "group",
        heading: "Display and behavior",
        items: [
          {
            name: "Default notebook page",
            desc: "Starting physical notebook page number when no prior daily log exists.",
            control: {
              type: "text",
              key: "defaultPage",
              placeholder: "1",
              validate: (value) => parsePage(value) === undefined ? "Enter a positive whole number." : undefined,
            },
          },
          {
            name: "Text direction",
            desc: "Auto detects RTL (Persian, Arabic, Hebrew) per entry using the first strong character.",
            control: {
              type: "dropdown", key: "directionMode",
              options: { auto: "Auto (per entry)", ltr: "Left-to-right (LTR)", rtl: "Right-to-left (RTL)" },
            },
          },
          {
            name: "Show carry-to-paper badges",
            desc: "Display interactive [paper:no] and [paper:ok] badges in views and notes.",
            control: { type: "toggle", key: "showPaperBadges" },
          },
          {
            name: "Auto-update monthly index",
            desc: "Keep Daily Notes/YYYY-MM-index.md in sync when saving daily logs.",
            control: { type: "toggle", key: "autoUpdateMonthlyIndex" },
          },
          {
            name: "Style entries in reading view",
            desc: "Render rapid-log lines with interactive signifiers and badges inside normal notes.",
            control: { type: "toggle", key: "enableReadingView" },
          },
          {
            name: "Style entries in live preview",
            desc: "Highlight signifiers, timestamps, and paper badges in the Markdown editor.",
            control: { type: "toggle", key: "enableLivePreview" },
          },
        ],
      },
    ];
  }

  getControlValue(key: string): unknown {
    if (!isSettingsKey(key)) return undefined;
    const value = this.host.settings[key];
    return key === "defaultPage" ? String(value) : value;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (!isSettingsKey(key)) return;
    if (key === "defaultPage") {
      const parsed = parsePage(value);
      if (parsed === undefined) return;
      value = parsed;
    } else if (key === "directionMode" && value !== "auto" && value !== "ltr" && value !== "rtl") {
      return;
    } else if (typeof value !== typeof DEFAULT_SETTINGS[key]) {
      return;
    }
    const settings = normalizeFolioSettings({ ...this.host.settings, [key]: value });
    this.host.settings = settings;
    await this.host.saveSettings();
    if (key === "directionMode" || key === "showPaperBadges") {
      this.host.refreshViews();
    }
  }
}

function parsePage(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return undefined;
  const parsed = Number(value.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}
