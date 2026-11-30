const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadStore(local = {}) {
  const context = vm.createContext({
    chrome: {
      runtime: { getManifest: () => ({ version: "1.47.0" }) },
      storage: { local },
    },
    crypto: { randomUUID: () => "generated-id" },
  });
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "store.js"), "utf8");
  vm.runInContext(source, context, { filename: "lib/store.js" });
  return context.JKDStore;
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

const completeConfig = {
  baseUrl: "https://example.atlassian.net",
  email: "facilitator@example.com",
  token: "secret-token",
  startDate: "2024-01-08",
  buildPeriodMode: "complete",
  runPeriodMode: "recent",
  aggregate: "average",
  stableThresholdPct: 17,
  engageDay: 1,
  engageStart: "08:30",
  engageEnd: "13:00",
  churnStartDay: 2,
  churnStartTime: "13:00",
  churnEndDay: 5,
  churnEndTime: "00:00",
  storyPointsField: "customfield_10042",
  projects: [
    {
      id: "team-1",
      name: "Delivery",
      key: "DEL",
      mode: "build",
      trackStoryPoints: true,
      extraJql: "project = DEL AND labels not in (archived)",
      waitingStatuses: ["Ready"],
      inProgressStatuses: ["In Progress"],
      doneStatuses: ["Done"],
      readyStatuses: ["Ready", "In Progress", "Done"],
      backlogStatuses: ["Backlog"],
      issueTypes: ["Story", "Bug"],
      leadTimeIssueTypes: ["Epic"],
      leadTimeStartStatus: "Approved",
      leadTimeFallbackEnabled: false,
      leadTimeStatuses: ["Ready"],
      cycleTimeIssueTypes: ["Story"],
      cycleTimeStartStatus: "In Progress",
      cycleTimeStatuses: ["In Progress"],
      runLabels: ["run"],
      maxPriorities: ["Highest", "High"],
      statusTimeFlow: {
        build: ["Ready", "In Progress"],
        run: ["New", "Investigating"],
      },
    },
    {
      id: "team-2",
      name: "Support",
      key: "SUP",
      mode: "run",
      trackStoryPoints: false,
      extraJql: "component = Support",
      waitingStatuses: ["New"],
      inProgressStatuses: ["Investigating"],
      doneStatuses: ["Resolved"],
      readyStatuses: ["New", "Investigating", "Resolved"],
      backlogStatuses: [],
      issueTypes: ["Incident"],
      leadTimeIssueTypes: [],
      leadTimeStartStatus: "",
      leadTimeFallbackEnabled: false,
      leadTimeStatuses: [],
      cycleTimeIssueTypes: [],
      cycleTimeStartStatus: "",
      cycleTimeStatuses: [],
      runLabels: ["support"],
      maxPriorities: ["Highest"],
      statusTimeFlow: {
        build: [],
        run: ["New", "Investigating", "Resolved"],
      },
    },
  ],
};

const configKey = "jkd_config";
const periodKey = "jkd_period_preferences";

function stored(initial) {
  const values = structuredClone(initial);
  const writes = [];
  const store = loadStore({
    async get(keys) {
      return Object.fromEntries([keys].flat().map((key) => [key, structuredClone(values[key])]));
    },
    async set(changes) {
      writes.push(Object.keys(changes));
      Object.assign(values, structuredClone(changes));
    },
  });
  return { values, writes, store };
}

test("legacy period preferences are readable until Apply writes only the dedicated key", async () => {
  const legacy = { ...completeConfig, macrocycleStart: completeConfig.startDate };
  delete legacy.startDate;
  const { values, writes, store } = stored({ [configKey]: legacy });
  assert.equal((await store.loadConfig()).startDate, "2024-01-08");
  await store.savePeriodPreferences({ startDate: "", runPeriodMode: "complete", token: "ignored" });
  assert.deepEqual(writes, [[periodKey]]);
  assert.deepEqual(values[configKey], legacy);
  assert.deepEqual(values[periodKey], { startDate: "", buildPeriodMode: "complete", runPeriodMode: "complete" });
  assert.equal((await store.loadConfig()).startDate, "");
});

test("import restores both parts while stale Settings drafts cannot roll back period preferences", async () => {
  const { values, writes, store } = stored({ [configKey]: completeConfig });
  const stale = await store.loadConfig();
  await store.saveConfig(stale);
  assert.equal((await store.loadConfig()).startDate, completeConfig.startDate);
  await store.saveImportedConfig({ ...completeConfig, startDate: "2026-11-16", runPeriodMode: "complete" });
  await store.saveConfig(stale);
  assert.deepEqual(writes, [[configKey], [configKey, periodKey], [configKey]]);
  assert.equal(Object.hasOwn(values[configKey], "startDate"), false);
  const effective = await store.loadConfig();
  assert.equal(effective.startDate, "2026-11-16");
  assert.equal(effective.runPeriodMode, "complete");
  assert.equal(store.buildExport(effective).config.startDate, "2026-11-16");
});

const localConnection = {
  baseUrl: "https://local.atlassian.net",
  email: "local@example.com",
  token: "local-token",
};

test("global and per-project settings round-trip while omitted JIRA settings stay private", () => {
  const store = loadStore();
  const exported = plain(store.buildExport(completeConfig, { includeJiraConnection: false }));
  const parsed = plain(store.parseImport(exported, localConnection));
  const imported = parsed.config;

  assert.equal(exported.formatVersion, store.EXPORT_FORMAT);
  assert.equal(exported.jiraConnectionIncluded, false);
  for (const key of ["baseUrl", "email", "token"]) {
    assert.equal(Object.hasOwn(exported.config, key), false, `${key} must not be exported`);
    assert.equal(imported[key], localConnection[key], `${key} must be retained from current settings`);
  }
  assert.equal(imported.startDate, completeConfig.startDate);
  assert.equal(imported.buildPeriodMode, completeConfig.buildPeriodMode);
  assert.equal(imported.runPeriodMode, completeConfig.runPeriodMode);
  assert.equal(imported.aggregate, completeConfig.aggregate);
  assert.equal(imported.stableThresholdPct, completeConfig.stableThresholdPct);
  assert.equal(imported.engageDay, completeConfig.engageDay);
  assert.equal(imported.engageStart, completeConfig.engageStart);
  assert.equal(imported.engageEnd, completeConfig.engageEnd);
  assert.equal(imported.churnStartDay, completeConfig.churnStartDay);
  assert.equal(imported.churnStartTime, completeConfig.churnStartTime);
  assert.equal(imported.churnEndDay, completeConfig.churnEndDay);
  assert.equal(imported.churnEndTime, completeConfig.churnEndTime);
  assert.equal(imported.storyPointsField, completeConfig.storyPointsField);
  assert.deepEqual(imported.projects, completeConfig.projects);
  assert.equal(parsed.jiraConnectionIncluded, false);
  assert.ok(parsed.warnings.some((warning) => warning.includes("kept from the current")));
});

test("explicitly included JIRA connection exports and imports all three fields", () => {
  const store = loadStore();
  const exported = plain(store.buildExport(completeConfig, { includeJiraConnection: true }));
  const imported = plain(store.parseImport(exported, {}).config);

  assert.equal(exported.jiraConnectionIncluded, true);
  for (const key of ["baseUrl", "email", "token"]) {
    assert.equal(exported.config[key], completeConfig[key]);
    assert.equal(imported[key], completeConfig[key]);
  }
});

test("project selection includes only checked IDs and retains source order", () => {
  const store = loadStore();
  const exported = plain(store.buildExport(completeConfig, {
    projectIds: ["team-2"],
  }));
  assert.deepEqual(exported.config.projects.map((project) => project.id), ["team-2"]);
  assert.equal(Object.hasOwn(exported.config, "baseUrl"), false);
});

test("an empty project selection exports global settings only without JIRA settings", () => {
  const store = loadStore();
  const exported = plain(store.buildExport(completeConfig, { projectIds: [] }));
  assert.deepEqual(exported.config.projects, []);
  assert.equal(Object.hasOwn(exported.config, "baseUrl"), false);
  assert.equal(Object.hasOwn(exported.config, "email"), false);
  assert.equal(Object.hasOwn(exported.config, "token"), false);
});

test("an import without JIRA settings requires a complete current connection", () => {
  const store = loadStore();
  const exported = plain(store.buildExport(completeConfig, {}));
  assert.throws(
    () => store.parseImport(exported, {}),
    /does not include JIRA connection settings.*no complete JIRA connection is configured/
  );
  assert.throws(
    () => store.parseImport(exported, { baseUrl: localConnection.baseUrl, email: localConnection.email }),
    /no complete JIRA connection is configured/
  );
});

test("legacy v4 exports without the token preserve the complete local connection", () => {
  const store = loadStore();
  const legacy = {
    app: "kanban-flow",
    formatVersion: 4,
    tokenIncluded: false,
    config: {
      baseUrl: completeConfig.baseUrl,
      email: completeConfig.email,
      projects: [],
    },
  };
  const imported = plain(store.parseImport(legacy, localConnection));
  assert.equal(imported.jiraConnectionIncluded, false);
  assert.deepEqual(imported.config && {
    baseUrl: imported.config.baseUrl,
    email: imported.config.email,
    token: imported.config.token,
  }, localConnection);
});

test("legacy v4 exports with the token still import the full JIRA connection", () => {
  const store = loadStore();
  const legacy = {
    app: "kanban-flow",
    formatVersion: 4,
    tokenIncluded: true,
    config: {
      baseUrl: completeConfig.baseUrl,
      email: completeConfig.email,
      token: completeConfig.token,
      projects: [],
    },
  };
  const imported = plain(store.parseImport(legacy, {}));
  assert.equal(imported.jiraConnectionIncluded, true);
  assert.equal(imported.config.baseUrl, completeConfig.baseUrl);
  assert.equal(imported.config.email, completeConfig.email);
  assert.equal(imported.config.token, completeConfig.token);
});

test("a file marked as containing JIRA settings must include the complete trio", () => {
  const store = loadStore();
  const incomplete = {
    app: "kanban-flow",
    formatVersion: 5,
    jiraConnectionIncluded: true,
    config: { baseUrl: completeConfig.baseUrl, email: completeConfig.email },
  };
  assert.throws(() => store.parseImport(incomplete, localConnection), /incomplete JIRA connection settings/);
});
