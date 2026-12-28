import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

// Use the real settings implementation with the smallest Obsidian runtime stub.
const result = await build({
  stdin: { contents: 'export * from "./src/settings"; export * from "./src/async-actions"; export { notices } from "obsidian";', resolveDir: process.cwd(), sourcefile: "settings-test-entry.mjs" },
  bundle: true,
  format: "esm",
  write: false,
  plugins: [{
    name: "obsidian-stub",
    setup(builder) {
      builder.onResolve({ filter: /^obsidian$/ }, () => ({ path: "obsidian", namespace: "mock" }));
      builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `
        export const notices = [];
        export class Notice { constructor(message) { notices.push(message); } }
        export class PluginSettingTab { constructor(app, plugin) {} }
      ` }));
    },
  }],
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);

test("normalizes persisted settings safely and preserves valid false and RTL values", () => {
  assert.deepEqual(mod.normalizeFolioSettings(null), mod.DEFAULT_SETTINGS);
  const loaded = mod.normalizeFolioSettings({
    dailyNotesFolder: "  Journal  ", spacesFolder: "", defaultPage: -5,
    directionMode: "rtl", showPaperBadges: false, enableLivePreview: "no",
  });
  assert.equal(loaded.dailyNotesFolder, "Journal");
  assert.equal(loaded.spacesFolder, "Spaces");
  assert.equal(loaded.defaultPage, 1);
  assert.equal(loaded.directionMode, "rtl");
  assert.equal(loaded.showPaperBadges, false);
  assert.equal(loaded.enableLivePreview, true);
});

function mockTab() {
  const saved = [];
  let refreshes = 0;
  const host = {
    settings: { ...mod.DEFAULT_SETTINGS },
    async saveSettings() { saved.push({ ...this.settings }); },
    refreshViews() { refreshes++; },
  };
  return { tab: new mod.FolioSettingTab({}, host), host, saved, refreshes: () => refreshes };
}

test("all existing setting controls are declared and searchable with native group headings", () => {
  const { tab } = mockTab();
  const defs = tab.getSettingDefinitions();
  assert.deepEqual(defs.map((group) => group.heading), ["Vault paths", "Display and behavior"]);
  const controls = defs.flatMap((group) => group.items);
  assert.deepEqual(controls.map((item) => item.control.key), [
    "dailyNotesFolder", "spacesFolder", "futureLogPath", "defaultPage",
    "directionMode", "showPaperBadges", "autoUpdateMonthlyIndex",
    "enableReadingView", "enableLivePreview",
  ]);
  assert.ok(controls.every((item) => item.name && item.searchable !== false));
  const page = controls.find((item) => item.control.key === "defaultPage").control;
  assert.equal(page.validate("13"), undefined);
  assert.ok(page.validate("2abc"));
  assert.equal(tab.getControlValue("defaultPage"), "1");
});

test("native control changes preserve persistence, normalization, and refresh behavior", async () => {
  const { tab, host, saved, refreshes } = mockTab();
  await tab.setControlValue("dailyNotesFolder", "  Logs  ");
  await tab.setControlValue("spacesFolder", " ");
  await tab.setControlValue("defaultPage", "52");
  await tab.setControlValue("directionMode", "rtl");
  await tab.setControlValue("showPaperBadges", false);
  assert.equal(host.settings.dailyNotesFolder, "Logs");
  assert.equal(host.settings.spacesFolder, "Spaces");
  assert.equal(host.settings.defaultPage, 52);
  assert.equal(host.settings.directionMode, "rtl");
  assert.equal(host.settings.showPaperBadges, false);
  assert.equal(saved.length, 5);
  assert.equal(refreshes(), 2);
  assert.deepEqual(saved.at(-1), host.settings);
});

test("rejects malformed control values without writing or refreshing", async () => {
  const { tab, host, saved, refreshes } = mockTab();
  for (const [key, value] of [["defaultPage", "0"], ["defaultPage", "10abc"], ["directionMode", "bad"], ["showPaperBadges", "false"], ["__proto__", {}]]) {
    await tab.setControlValue(key, value);
  }
  assert.deepEqual(host.settings, mod.DEFAULT_SETTINGS);
  assert.equal(saved.length, 0);
  assert.equal(refreshes(), 0);
});

test("async UI wrappers return void, pass arguments, and catch failures", async () => {
  mod.notices.length = 0;
  let received;
  const listener = mod.asyncAction(async (value) => { received = value; });
  assert.equal(listener("value"), undefined);
  assert.equal(received, "value");
  assert.equal(mod.runAction(async () => { throw new Error("write failed"); }), undefined);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(mod.notices, ["Folio: write failed"]);
  assert.equal(mod.asyncAction(() => { throw new Error("immediate failure"); })(), undefined);
  assert.equal(mod.notices.at(-1), "Folio: immediate failure");
});
