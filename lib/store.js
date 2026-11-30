/* Kanban Flow — configuration storage (chrome.storage.local) */
(function (global) {
  "use strict";
  const api = typeof browser !== "undefined" ? browser : chrome;
  const KEY = "jkd_config";
  const PERIOD_KEY = "jkd_period_preferences";
  const PERIOD_FIELDS = ["startDate", "buildPeriodMode", "runPeriodMode"];

  const DEFAULT_CONFIG = {
    baseUrl: "",
    email: "",
    token: "",
    weeks: 3,
    // Analysis start date = first week of the Complete period (ISO date).
    // Last weeks ignores it; Complete without it falls back to Last weeks.
    startDate: "",
    // Dashboard period preferences are global but independent per mode.
    // "recent" = current week + 4 previous weeks; "complete" = up to the
    // first 52 weeks from startDate.
    buildPeriodMode: "recent",
    runPeriodMode: "recent",
    aggregate: "median", // "median" | "average"
    stableThresholdPct: 10,
    // Weekly counting windows (global setting, applied to all build teams).
    // day: 0 = Monday … 6 = Sunday; time "HH:MM" (24:00 accepted).
    engageDay: 0,
    engageStart: "00:00",
    engageEnd: "12:00",
    churnStartDay: 0,
    churnStartTime: "12:00",
    churnEndDay: 5, // Saturday 00:00 = Friday end of day (exclusive boundary)
    churnEndTime: "00:00",
    // JIRA field holding the story points (customfield_100xx). Empty => automatic
    // detection by field name ("Story Points" / "Story point estimate").
    storyPointsField: "",
    projects: [
      // {
      //   id: "uuid",
      //   name: "Team A",
      //   key: "PROJ",
      //   mode: "build",              // "build" (Kanban flow) | "run" (support/run)
      //   waitingStatuses: ["Ready"],
      //   inProgressStatuses: ["In Progress"],
      //   doneStatuses: ["Done"],
      //   readyStatuses: ["Ready", "In Progress", "Done"], // derived board-status union
      //   backlogStatuses: ["Backlog"],
      //   issueTypes: ["Story", "Bug"],   // empty = every issue type counted
      //   leadTimeIssueTypes: [],      // empty = every type for this Build team
      //   leadTimeStartStatus: "",     // explicit Lead start status
      //   leadTimeFallbackEnabled: true,// fallback to common non-Done statuses when start is not reached
      //   leadTimeStatuses: [],        // legacy v1.37 status-inclusion filter
      //   cycleTimeIssueTypes: [],     // empty = every type for this Build team
      //   cycleTimeStartStatus: "",    // empty = measure from issue creation
      //   cycleTimeStatuses: [],       // legacy v1.37 status-inclusion filter
      //   trackStoryPoints: false,     // track story points (build mode)
      //   runLabels: ["run", "support"], // labels identifying run tickets
      //   maxPriorities: ["Highest"],    // "highest" priority values
      //   statusTimeFlow: { build: ["Ready", "In Progress"], run: ["New", "Investigating"] },
      //   extraJql: ""
      // }
    ],
  };

  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function storageGet(key) {
    return new Promise((resolve, reject) => {
      try {
        const r = api.storage.local.get(key);
        if (r && typeof r.then === "function") {
          r.then(resolve, reject); // Firefox (promise)
        } else {
          api.storage.local.get(key, (res) => {
            const err = api.runtime.lastError;
            if (err) reject(err);
            else resolve(res);
          });
        }
      } catch (e) {
        reject(e);
      }
    });
  }

  function storageSet(obj) {
    return new Promise((resolve, reject) => {
      try {
        const r = api.storage.local.set(obj);
        if (r && typeof r.then === "function") {
          r.then(resolve, reject);
        } else {
          api.storage.local.set(obj, () => {
            const err = api.runtime.lastError;
            if (err) reject(err);
            else resolve();
          });
        }
      } catch (e) {
        reject(e);
      }
    });
  }

  function list(value) {
    return Array.isArray(value)
      ? value.map((item) => String(item || "").trim()).filter(Boolean)
      : [];
  }

  function mergeLists(...values) {
    const seen = new Set();
    const merged = [];
    values.flat().forEach((value) => {
      const text = String(value || "").trim();
      const key = text.toLowerCase();
      if (!text || seen.has(key)) return;
      seen.add(key);
      merged.push(text);
    });
    return merged;
  }

  // Older settings stored the whole board in readyStatuses. When splitting it
  // into workflow categories, retain the old board while moving statuses that
  // already had dedicated in-progress or closing settings out of Waiting.
  function waitingStatusesFor(project) {
    const p = project && typeof project === "object" ? project : {};
    if (Object.prototype.hasOwnProperty.call(p, "waitingStatuses")) {
      return list(p.waitingStatuses);
    }
    const alreadyCategorized = new Set(
      [...list(p.inProgressStatuses), ...list(p.doneStatuses)]
        .map((status) => status.toLowerCase())
    );
    return list(p.readyStatuses).filter((status) => !alreadyCategorized.has(status.toLowerCase()));
  }

  function normalizeProject(project, legacyFilters) {
    const p = project && typeof project === "object" ? project : {};
    const legacy = legacyFilters || {};
    const inherit = (key) => Object.prototype.hasOwnProperty.call(p, key)
      ? list(p[key]) : list(legacy[key]);
    const waitingStatuses = waitingStatusesFor(p);
    const inProgressStatuses = list(p.inProgressStatuses);
    const doneStatuses = list(p.doneStatuses);
    const readyStatuses = mergeLists(waitingStatuses, inProgressStatuses, doneStatuses);
    const build = p.mode !== "run";
    return Object.assign({}, p, {
      waitingStatuses,
      inProgressStatuses,
      doneStatuses,
      readyStatuses,
      backlogStatuses: list(p.backlogStatuses),
      leadTimeIssueTypes: build ? inherit("leadTimeIssueTypes") : [],
      leadTimeStartStatus: build ? String(p.leadTimeStartStatus || "").trim() : "",
      leadTimeFallbackEnabled: build
        ? (p.leadTimeFallbackEnabled == null ? true : !!p.leadTimeFallbackEnabled)
        : false,
      leadTimeStatuses: build ? inherit("leadTimeStatuses") : [],
      cycleTimeIssueTypes: build ? inherit("cycleTimeIssueTypes") : [],
      cycleTimeStartStatus: build ? String(p.cycleTimeStartStatus || "").trim() : "",
      cycleTimeStatuses: build ? inherit("cycleTimeStatuses") : [],
    });
  }

  function legacyDurationFilters(src) {
    return {
      leadTimeIssueTypes: list(src && src.leadTimeIssueTypes),
      leadTimeStatuses: list(src && src.leadTimeStatuses),
      cycleTimeIssueTypes: list(src && src.cycleTimeIssueTypes),
      cycleTimeStatuses: list(src && src.cycleTimeStatuses),
    };
  }

  function periodPreferences(saved, overrides = {}) {
    const legacyStart = saved.startDate || saved.macrocycleStart;
    const prefs = Object.assign({}, saved, {
      startDate: typeof legacyStart === "string" ? legacyStart : "",
    }, overrides);
    return {
      startDate: typeof prefs.startDate === "string" ? prefs.startDate : "",
      buildPeriodMode: prefs.buildPeriodMode === "complete" ? "complete" : "recent",
      runPeriodMode: prefs.runPeriodMode === "complete" ? "complete" : "recent",
    };
  }

  function settingsWithoutPeriod(cfg) {
    const settings = Object.assign({}, cfg);
    PERIOD_FIELDS.forEach((key) => delete settings[key]);
    delete settings.macrocycleStart;
    return settings;
  }

  async function loadConfig() {
    const res = await storageGet([KEY, PERIOD_KEY]);
    const saved = res[KEY] || {};
    const cfg = Object.assign({}, DEFAULT_CONFIG, saved, periodPreferences(saved, res[PERIOD_KEY]));
    const legacy = legacyDurationFilters(saved);
    cfg.projects = Array.isArray(saved.projects)
      ? saved.projects.map((project) => normalizeProject(project, legacy)) : [];
    delete cfg.macrocycleStart;
    delete cfg.leadTimeIssueTypes;
    delete cfg.leadTimeStatuses;
    delete cfg.cycleTimeIssueTypes;
    delete cfg.cycleTimeStatuses;
    return cfg;
  }

  async function saveConfig(cfg) {
    const res = await storageGet(KEY);
    const saved = res[KEY] || {};
    const settings = settingsWithoutPeriod(cfg);
    // Preserve the original fallback until a period is applied or imported.
    // Ordinary Settings saves must not write the dashboard's preference key.
    [...PERIOD_FIELDS, "macrocycleStart"].forEach((key) => {
      if (Object.hasOwn(saved, key)) settings[key] = saved[key];
    });
    await storageSet({ [KEY]: settings });
  }

  async function savePeriodPreferences(changes) {
    const res = await storageGet([KEY, PERIOD_KEY]);
    const current = periodPreferences(res[KEY] || {}, res[PERIOD_KEY]);
    await storageSet({ [PERIOD_KEY]: periodPreferences({}, Object.assign(current, changes)) });
  }

  async function saveImportedConfig(cfg) {
    // An intentional import restores both parts together. The JSON export
    // format remains unchanged, including the legacy period fields.
    await storageSet({ [KEY]: settingsWithoutPeriod(cfg), [PERIOD_KEY]: periodPreferences(cfg) });
  }

  /* ---------- Configuration export / import ----------
   * Goal: avoid having to re-enter everything after an extension update
   * (local storage is lost if the extension is removed/reinstalled, and
   * always on a Firefox temporary add-on).
   * JIRA connection settings (site URL, Atlassian email, and API token) are
   * exported together only on explicit request because the API token is secret.
   */
  const EXPORT_FORMAT = 5;
  const EXPORT_APP = "kanban-flow";

  function extensionVersion() {
    try {
      return (api.runtime.getManifest() || {}).version || "";
    } catch (e) {
      return "";
    }
  }

  function buildExport(cfg, options) {
    const includeJiraConnection = !!(options && (
      Object.prototype.hasOwnProperty.call(options, "includeJiraConnection")
        ? options.includeJiraConnection : options.includeToken
    ));
    const config = Object.assign({}, cfg);
    const projects = Array.isArray(cfg.projects) ? cfg.projects : [];
    const selectedIds = options && Array.isArray(options.projectIds)
      ? new Set(options.projectIds.map((id) => String(id)))
      : null;
    config.projects = selectedIds
      ? projects.filter((project) => project && selectedIds.has(String(project.id || "")))
      : projects;
    if (!includeJiraConnection) {
      delete config.baseUrl;
      delete config.email;
      delete config.token;
    }
    return {
      app: EXPORT_APP,
      formatVersion: EXPORT_FORMAT,
      extensionVersion: extensionVersion(),
      exportedAt: new Date().toISOString(),
      jiraConnectionIncluded: includeJiraConnection,
      config,
    };
  }

  function hasJiraConnection(config) {
    return ["baseUrl", "email", "token"].every((key) =>
      typeof (config && config[key]) === "string" && config[key].trim()
    );
  }

  function importIncludesJiraConnection(data, src) {
    if (Object.prototype.hasOwnProperty.call(data, "jiraConnectionIncluded")) {
      return data.jiraConnectionIncluded === true;
    }
    // Compatibility with format v4, where only the token was opt-in but the
    // site URL and e-mail were always present in the export.
    if (Object.prototype.hasOwnProperty.call(data, "tokenIncluded")) {
      return data.tokenIncluded === true;
    }
    return ["baseUrl", "email", "token"].some((key) =>
      Object.prototype.hasOwnProperty.call(src, key)
    );
  }

  /* Validates an imported file and merges it with the current config.
   * Returns { config, warnings }. Throws an Error if the file is invalid.
   * A token missing from the file never overwrites the one already in place.
   */
  function parseImport(payload, currentCfg) {
    let data = payload;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch (e) {
        throw new Error("Unreadable file: this is not valid JSON.");
      }
    }
    if (!data || typeof data !== "object") throw new Error("Empty or invalid file.");
    if (data.app && data.app !== EXPORT_APP) {
      throw new Error("This file does not come from Kanban Flow.");
    }
    if (data.formatVersion && Number(data.formatVersion) > EXPORT_FORMAT) {
      throw new Error(
        "File created by a newer version of the extension. Please update the extension."
      );
    }
    const src = data.config && typeof data.config === "object" ? data.config : data;
    const day = (v, def) => {
      const d = Number(v);
      return Number.isInteger(d) && d >= 0 && d <= 6 ? d : def;
    };
    const hm = (v, def) => (/^\d{1,2}:\d{2}$/.test(String(v || "")) ? String(v) : def);
    const warnings = [];
    const current = currentCfg || {};
    const legacy = legacyDurationFilters(src);

    const cfg = Object.assign({}, DEFAULT_CONFIG, {
      // JIRA connection values are restored together below, never field by field.
      baseUrl: "",
      email: "",
      token: "",
      // "macrocycleStart" = legacy key (files exported before 1.26.0).
      startDate:
        typeof src.startDate === "string"
          ? src.startDate
          : typeof src.macrocycleStart === "string"
            ? src.macrocycleStart
            : current.startDate || "",
      buildPeriodMode: src.buildPeriodMode === "complete" ||
        (src.buildPeriodMode == null && current.buildPeriodMode === "complete")
        ? "complete" : "recent",
      runPeriodMode: src.runPeriodMode === "complete" ||
        (src.runPeriodMode == null && current.runPeriodMode === "complete")
        ? "complete" : "recent",
      aggregate: src.aggregate === "average" ? "average" : "median",
      stableThresholdPct: Number.isFinite(Number(src.stableThresholdPct))
        ? Math.max(0, Math.min(100, Number(src.stableThresholdPct)))
        : DEFAULT_CONFIG.stableThresholdPct,
      engageDay: day(src.engageDay, DEFAULT_CONFIG.engageDay),
      engageStart: hm(src.engageStart, DEFAULT_CONFIG.engageStart),
      engageEnd: hm(src.engageEnd, DEFAULT_CONFIG.engageEnd),
      churnStartDay: day(src.churnStartDay, DEFAULT_CONFIG.churnStartDay),
      churnStartTime: hm(src.churnStartTime, DEFAULT_CONFIG.churnStartTime),
      churnEndDay: day(src.churnEndDay, DEFAULT_CONFIG.churnEndDay),
      churnEndTime: hm(src.churnEndTime, DEFAULT_CONFIG.churnEndTime),
      storyPointsField:
        typeof src.storyPointsField === "string" ? src.storyPointsField.trim() : "",
    });
    const jiraConnectionIncluded = importIncludesJiraConnection(data, src);
    if (jiraConnectionIncluded) {
      const importedConnection = {
        baseUrl: typeof src.baseUrl === "string" ? src.baseUrl.trim() : "",
        email: typeof src.email === "string" ? src.email.trim() : "",
        token: typeof src.token === "string" ? src.token.trim() : "",
      };
      if (!hasJiraConnection(importedConnection)) {
        throw new Error(
          "The file includes incomplete JIRA connection settings. The site URL, Atlassian e-mail, and API token must all be present."
        );
      }
      Object.assign(cfg, importedConnection);
    } else {
      const currentConnection = {
        baseUrl: typeof current.baseUrl === "string" ? current.baseUrl.trim() : "",
        email: typeof current.email === "string" ? current.email.trim() : "",
        token: typeof current.token === "string" ? current.token.trim() : "",
      };
      if (!hasJiraConnection(currentConnection)) {
        throw new Error(
          "This file does not include JIRA connection settings, and no complete JIRA connection is configured. Add a site URL, Atlassian e-mail, and API token, or import a file that includes all three."
        );
      }
      Object.assign(cfg, currentConnection);
      warnings.push("JIRA connection settings kept from the current configuration.");
    }

    const projects = Array.isArray(src.projects) ? src.projects : [];
    cfg.projects = projects
      .filter((p) => p && typeof p === "object")
      .map((p) => {
        return {
          id: typeof p.id === "string" && p.id ? p.id : uuid(),
          name: String(p.name || "").trim(),
          key: String(p.key || "").trim(),
          mode: p.mode === "run" ? "run" : "build",
          trackStoryPoints: !!p.trackStoryPoints,
          waitingStatuses: waitingStatusesFor(p),
          inProgressStatuses: list(p.inProgressStatuses),
          doneStatuses: list(p.doneStatuses),
          readyStatuses: mergeLists(
            waitingStatusesFor(p),
            p.inProgressStatuses,
            p.doneStatuses
          ),
          backlogStatuses: list(p.backlogStatuses),
          issueTypes: list(p.issueTypes),
          leadTimeIssueTypes: p.mode === "run" ? [] : (Object.prototype.hasOwnProperty.call(p, "leadTimeIssueTypes")
            ? list(p.leadTimeIssueTypes) : list(legacy.leadTimeIssueTypes)),
          leadTimeStartStatus: p.mode === "run" ? "" : String(p.leadTimeStartStatus || "").trim(),
          leadTimeFallbackEnabled: p.mode === "run" ? false : (p.leadTimeFallbackEnabled == null ? true : !!p.leadTimeFallbackEnabled),
          leadTimeStatuses: p.mode === "run" ? [] : (Object.prototype.hasOwnProperty.call(p, "leadTimeStatuses")
            ? list(p.leadTimeStatuses) : list(legacy.leadTimeStatuses)),
          cycleTimeIssueTypes: p.mode === "run" ? [] : (Object.prototype.hasOwnProperty.call(p, "cycleTimeIssueTypes")
            ? list(p.cycleTimeIssueTypes) : list(legacy.cycleTimeIssueTypes)),
          cycleTimeStartStatus: p.mode === "run" ? "" : String(p.cycleTimeStartStatus || "").trim(),
          cycleTimeStatuses: p.mode === "run" ? [] : (Object.prototype.hasOwnProperty.call(p, "cycleTimeStatuses")
            ? list(p.cycleTimeStatuses) : list(legacy.cycleTimeStatuses)),
          runLabels: list(p.runLabels),
          maxPriorities: list(p.maxPriorities),
          statusTimeFlow: {
            build: list(p.statusTimeFlow && p.statusTimeFlow.build),
            run: list(p.statusTimeFlow && p.statusTimeFlow.run),
          },
          extraJql: String(p.extraJql || ""),
        };
      });

    if (Object.keys(src).some((key) => [
      "leadTimeIssueTypes", "leadTimeStatuses", "cycleTimeIssueTypes", "cycleTimeStatuses",
    ].includes(key))) {
      warnings.push("Lead/Cycle filters from this older export were copied to each team.");
    }
    if (!cfg.projects.length) warnings.push("No team in the imported file.");
    return { config: cfg, warnings, jiraConnectionIncluded };
  }

  global.JKDStore = {
    loadConfig,
    saveConfig,
    savePeriodPreferences,
    saveImportedConfig,
    settingsWithoutPeriod,
    uuid,
    DEFAULT_CONFIG,
    buildExport,
    parseImport,
    hasJiraConnection,
    EXPORT_FORMAT,
  };
})(typeof self !== "undefined" ? self : this);
