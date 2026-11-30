"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

process.env.TZ = "UTC";
const context = vm.createContext({ console, Intl, Date, Map, Set, Math, Number, String, Array, Object });
context.self = context;
for (const file of ["lib/metrics.js", "lib/export-markdown.js"]) {
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
    context,
    { filename: file }
  );
}
const metrics = context.JKDMetrics;

function buildIssue(key, closedAt, durationDays) {
  const created = new Date(closedAt.getTime() - durationDays * 24 * 60 * 60 * 1000);
  return {
    key,
    fields: {
      created: created.toISOString(),
      resolutiondate: closedAt.toISOString(),
      summary: key,
      labels: [],
      status: { name: "Done" },
      issuetype: { name: "Task" },
    },
    changelog: { histories: [], total: 0 },
  };
}

async function analyzeBuild(aggregateMode) {
  const currentWeekStart = metrics.startOfWeek(new Date());
  const closedAt = metrics.addDays(currentWeekStart, -4);
  closedAt.setHours(12, 0, 0, 0);
  const issues = [1, 3, 20].map((duration, index) =>
    buildIssue(`OPS-${index + 1}`, closedAt, duration)
  );
  let searches = 0;
  const client = {
    baseUrl: "https://example.atlassian.net",
    async searchAll() {
      searches += 1;
      return searches === 1 ? issues : [];
    },
  };
  const project = {
    id: "ops",
    name: "Operations",
    key: "OPS",
    mode: "build",
    issueTypes: [],
    doneStatuses: ["Done"],
    readyStatuses: [],
    backlogStatuses: [],
    waitingStatuses: [],
    inProgressStatuses: [],
    leadTimeIssueTypes: [],
    cycleTimeIssueTypes: [],
    leadTimeStatuses: [],
    cycleTimeStatuses: [],
    statusTimeFlow: { build: [], run: [] },
  };
  const result = await metrics.analyzeProject(client, project, {
    buildPeriodMode: "recent",
    aggregate: aggregateMode,
    stableThresholdPct: 10,
  });
  const weekIndex = result.weeks.findIndex((week) =>
    closedAt >= week.start && closedAt < week.end
  );
  assert.notEqual(weekIndex, -1, "fixture closure should fall inside the loaded period");
  return { result, weekIndex };
}

function runIssue(key, createdValue, closedAt) {
  const history = {
    created: closedAt.toISOString(),
    items: [{ field: "status", fieldId: "status", fromString: "In Progress", toString: "Done" }],
  };
  return {
    key,
    fields: {
      ...(createdValue === undefined ? {} : { created: createdValue }),
      updated: closedAt.toISOString(),
      resolutiondate: closedAt.toISOString(),
      resolution: { name: "Done" },
      summary: key,
      labels: ["support"],
      status: { name: "Done" },
      assignee: null,
      priority: null,
    },
    changelog: { histories: [history], total: 1 },
  };
}

test("mean and median use standard arithmetic, handle empty/even populations, and preserve zero", () => {
  assert.equal(metrics.average([]), null);
  assert.equal(metrics.median([]), null);
  assert.equal(metrics.average([0, 24, 48, 72]), 36);
  assert.equal(metrics.median([0, 24, 48, 72]), 36);
  assert.equal(metrics.average([1, 3, 20]), 8);
  assert.equal(metrics.median([1, 3, 20]), 3);
  assert.equal(metrics.aggregate([1, 3, 20], "average"), 8);
  assert.equal(metrics.aggregate([1, 3, 20], "median"), 3);
  assert.equal(metrics.aggregate([1, 3, 20], "unexpected"), 3);
});

test("Cycle Time weekly aggregation drives its metric, chart label, trend input and Markdown label only", async () => {
  const medianResult = await analyzeBuild("median");
  const averageResult = await analyzeBuild("average");
  const index = medianResult.weekIndex;

  assert.equal(medianResult.result.cycleWeekly[index], 3);
  assert.equal(averageResult.result.cycleWeekly[index], 8);
  assert.equal(medianResult.result.cycleCounts[index], 3);
  assert.equal(averageResult.result.cycleCounts[index], 3);
  assert.deepEqual(
    JSON.parse(JSON.stringify(medianResult.result.details.map((ticket) => ticket.cycleDays).sort((a, b) => a - b))),
    [1, 3, 20]
  );
  assert.equal(medianResult.result.leadWeekly[index], 8);
  assert.equal(averageResult.result.leadWeekly[index], 8);

  for (const [result, expectedLabel, expectedValue] of [
    [medianResult.result, "Median cycle time", "3.0 d"],
    [averageResult.result, "Average cycle time", "8.0 d"],
  ]) {
    const markdown = context.JKDMarkdown.build({
      project: { name: "Operations", key: "OPS" },
      mode: "build",
      result,
      selectedWeekIndex: index,
      stableThresholdPct: 10,
      detailLevel: "summary",
      generatedAt: new Date(),
    }).markdown;
    assert.ok(markdown.includes(`| ${expectedLabel} | ${expectedValue} |`));
    assert.match(markdown, /Delivered throughput.*(?:Median|Average) cycle time/);
  }

  const dashboard = fs.readFileSync(path.join(__dirname, "..", "dashboard.js"), "utf8");
  assert.match(dashboard, /const aggregationName = r\.aggregate === "average" \? "Average" : "Median";/);
  assert.match(dashboard, /title: `\$\{aggregationName\} cycle time per week/);
  assert.match(dashboard, /seriesLabel: `\$\{aggregationName\} cycle time`/);
  assert.match(dashboard, /labels, values: r\.cycleWeekly/);
});

test("Run resolution mean excludes missing, invalid, and negative durations but retains zero", async () => {
  const now = new Date();
  const currentWeekStart = metrics.startOfWeek(now);
  const previousWeekStart = metrics.addDays(currentWeekStart, -7);
  const closedAt = metrics.addDays(previousWeekStart, 3);
  closedAt.setHours(12, 0, 0, 0);
  const issues = [
    runIssue("OPS-1", new Date(closedAt.getTime()).toISOString(), closedAt),
    runIssue("OPS-2", new Date(closedAt.getTime() - 24 * 60 * 60 * 1000).toISOString(), closedAt),
    runIssue("OPS-3", new Date(closedAt.getTime() - 48 * 60 * 60 * 1000).toISOString(), closedAt),
    runIssue("OPS-4", new Date(closedAt.getTime() - 72 * 60 * 60 * 1000).toISOString(), closedAt),
    runIssue("OPS-5", "not-a-date", closedAt),
    runIssue("OPS-6", undefined, closedAt),
    runIssue("OPS-7", new Date(closedAt.getTime() + 24 * 60 * 60 * 1000).toISOString(), closedAt),
  ];
  const client = {
    baseUrl: "https://example.atlassian.net",
    async searchAll() { return issues; },
  };
  const result = await metrics.analyzeRunProject(client, {
    key: "OPS",
    name: "Operations",
    runLabels: ["support"],
    issueTypes: [],
    doneStatuses: ["Done"],
    backlogStatuses: [],
    maxPriorities: [],
    statusTimeFlow: { run: [] },
  }, { runPeriodMode: "recent" });
  const weekIndex = result.weeks.findIndex((week) => week.start.getTime() === previousWeekStart.getTime());
  assert.notEqual(weekIndex, -1);

  const snapshot = result.snapshots[weekIndex];
  assert.equal(snapshot.closedThisWeek, 7);
  assert.equal(snapshot.avgResolutionCount, 4);
  assert.equal(snapshot.avgResolutionHours, 36);

  const markdown = context.JKDMarkdown.build({
    project: { name: "Operations", key: "OPS" },
    mode: "run",
    result,
    selectedWeekIndex: weekIndex,
    detailLevel: "summary",
    generatedAt: now,
  }).markdown;
  assert.match(markdown, /\| Average resolution time \| 1\.5 d \|/);
  assert.match(markdown, /4 of 7 closed; previous/);
  assert.equal(snapshot.closedList.find((ticket) => ticket.key === "OPS-1").hoursOpenToClosed, 0);
  for (const key of ["OPS-5", "OPS-6", "OPS-7"]) {
    assert.equal(snapshot.closedList.find((ticket) => ticket.key === key).hoursOpenToClosed, null);
  }
});

test("a refresh with incomplete settings clears stale dashboard and export state", () => {
  const dashboard = fs.readFileSync(path.join(__dirname, "..", "dashboard.js"), "utf8");
  assert.match(dashboard, /function clearDashboard\(\)\s*\{[\s\S]*?lastRender = null;[\s\S]*?loadedResult = null;/);
  assert.match(dashboard, /if \(!cfg\.baseUrl \|\| !cfg\.email \|\| !cfg\.token\) \{\s*clearDashboard\(\);/);
  assert.match(dashboard, /if \(requestId !== analysisRequestId\) return;/);
});
