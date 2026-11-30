"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

process.env.TZ = "Europe/Paris";
function setup(reference) {
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [reference.getTime()])); }
    static now() { return reference.getTime(); }
  }
  const env = vm.createContext({ Date: FixedDate });
  env.self = env;
  for (const file of ["metrics", "export-markdown"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "lib", `${file}.js`), "utf8"), env);
  }
  return { metrics: env.JKDMetrics, markdown: env.JKDMarkdown };
}

function change(at, item) {
  return { created: at.toISOString(), items: [item] };
}
function status(at, fromString, toString, to) {
  return change(at, { field: "status", fromString, toString, to });
}
function issue(key, created, name, fields = {}, histories = [], metadata = {}) {
  return {
    key,
    fields: { created: created.toISOString(), status: { name }, resolution: null, ...fields },
    changelog: { total: histories.length, histories, ...metadata },
  };
}
const baseUrl = "https://sample.atlassian.net";
const project = { key: "OPS", name: "Operations", doneStatuses: ["Closed"] };

function day(value) { return new Date(`${value}T00:00:00+01:00`); }

test("Build and Epic searches find resolution-date fallbacks without double counting or displacing the canonical transition", async () => {
  const { metrics, markdown } = setup(day("2026-11-18"));
  const creation = day("2026-10-03");
  const date = "2026-11-10";
  const resolutiondate = day(date).toISOString();
  const transitionDate = day("2026-11-04");
  const catalogDone = { id: "700", name: "Released", categoryKey: "done" };
  const catalogOpen = { id: "800", name: "Review", categoryKey: "indeterminate" };
  const task = { issuetype: { name: "Task" }, resolutiondate };
  const epic = { issuetype: { name: "Epic" }, resolutiondate };
  const tasks = [
    issue("OPS-FALLBACK", creation, "Released", task, [], { isLast: false }),
    issue("OPS-BOTH", creation, "Released", task, [status(transitionDate, "Review", "Former name", "700")]),
    issue("OPS-REOPENED", creation, "Review", task, [status(day("2026-11-02"), "Review", "Released", "700"), status(day("2026-11-03"), "Released", "Review", "800")]),
    issue("OPS-NOT-DONE", creation, "Review", task),
    issue("OPS-BOUNDARY", creation, "Released", { ...task, resolutiondate: day("2026-11-23").toISOString() }),
    issue("OPS-OLD-TRANSITION", creation, "Released", task, [status(day("2026-10-15"), "Review", "Released", "700")]),
    issue("OPS-WRONG-TYPE", creation, "Released", epic),
    issue("OPS-INVALID-DATE", creation, "Released", { ...task, resolutiondate: "invalid" }),
  ];
  const epics = [
    issue("OPS-EPIC-FALLBACK", creation, "Released", epic, [], { isLast: false }),
    issue("OPS-EPIC-BOTH", creation, "Released", epic, [status(transitionDate, "Review", "Released", "700")]),
    issue("OPS-EPIC-NOT-DONE", creation, "Review", epic),
    issue("OPS-TASK", creation, "Released", task),
  ];
  const result = await metrics.analyzeProject({
    baseUrl,
    async getProjectStatusGroups() { return [{ issueTypeName: "Task", statuses: [catalogDone, catalogOpen] }]; },
    async getChangelog() { throw new Error("Incomplete history"); },
    async searchAll(jql) {
      if (jql.includes("statusCategory != Done")) return [];
      const isEpic = jql.includes('issuetype = "Epic"');
      assert.match(jql, /status CHANGED TO "Released" DURING \("2026-10-19", "2026-11-23"\)/);
      assert.match(jql, /OR \(resolutiondate >= "2026-10-19" AND resolutiondate < "2026-11-23"\)/);
      if (isEpic) {
        assert.doesNotMatch(jql, /component|issuetype IN/);
        return epics;
      }
      assert.match(jql, /issuetype IN \("Task"\).*component = "Delivery"/);
      return tasks;
    },
  }, { ...project, issueTypes: ["Task"], extraJql: 'component = "Delivery"' }, {});
  assert.deepEqual(Array.from(result.details, (t) => t.key), ["OPS-FALLBACK", "OPS-BOTH", "OPS-REOPENED"]);
  assert.equal(result.details[1].doneDate.getTime(), transitionDate.getTime());
  assert.equal(result.throughput.reduce((sum, value) => sum + value, 0), 3);
  assert.equal(result.leadOverview.closedIssueCount, 2);
  assert.equal(result.leadOverview.latestClosed.key, "OPS-EPIC-FALLBACK");
  assert.equal(result.deliveryIncompleteHistoryCount, 1);
  assert.equal(result.leadOverview.closedIncompleteHistoryCount, 1);
  const text = markdown.build({ project, mode: "build", result, selectedWeekIndex: 4, detailLevel: "summary" }).markdown;
  assert.match(text, /1 delivery candidate\(s\) had incomplete changelogs/);
  assert.match(text, /1 Epic closure candidate\(s\) had incomplete changelogs/);
  const start = result.weeks[0].start;
  assert.equal(result.leadOverview.averageClosedDays, ((day(date) - start) + (transitionDate - start)) / (2 * 86400000));
});

test("Build without Done names still requires local Done category for a resolution-date fallback", async () => {
  const { metrics } = setup(day("2026-11-18"));
  const created = day("2026-11-03");
  const resolutiondate = day("2026-11-09").toISOString();
  const issues = [
    issue("OPS-DONE", created, "Released", { resolutiondate, status: { name: "Released", statusCategory: { key: "done" } } }),
    issue("OPS-REVIEW", created, "Review", { resolutiondate }),
  ];
  const result = await metrics.analyzeProject({ baseUrl, async searchAll(jql) {
    return jql.includes('issuetype = "Epic"') ? [] : issues;
  } }, { key: "OPS" }, {});
  assert.match(result.jql, /resolutiondate >= "2026-10-19" AND resolutiondate < "2026-11-23"/);
  assert.doesNotMatch(result.jql, /status CHANGED/);
  assert.deepEqual(Array.from(result.details, (t) => t.key), ["OPS-DONE"]);
});

test("Run rewinds a set-then-cleared resolution and flags unknown historical stock", async () => {
  const { metrics, markdown } = setup(day("2026-11-18"));
  const created = day("2026-11-02");
  const resolve = change(day("2026-11-05"), { fieldId: "resolution", from: null, to: "10001", toString: null });
  const reopen = change(day("2026-11-16"), { field: "Resolution", from: "10001", to: null, toString: "stray display text" });
  const issues = [
    issue("OPS-REOPENED", created, "Investigating", {}, [resolve, reopen]),
    issue("OPS-OPEN", created, "Investigating", {}, [change(day("2026-11-16"), { field: "resolution", from: null, to: "10001" })]),
    issue("OPS-UNKNOWN", created, "Investigating", {}, [change(day("2026-11-16"), { field: "resolution", to: null })]),
    issue("OPS-PARTIAL", created, "Investigating", {}, [], { isLast: false }),
    issue("OPS-ABSENT", created, "Investigating", { resolution: undefined }),
  ];
  delete issues[4].fields.resolution;
  // Give the newly resolved ticket a present resolution so its history and current state agree.
  issues[1].fields.resolution = { id: "10001" };
  const result = await metrics.analyzeRunProject({ baseUrl, async searchAll() { return issues; }, async getChangelog() { throw new Error("Incomplete"); } }, project, {});
  assert.deepEqual(Array.from(result.snapshots.slice(-3), (week) => Array.from(week.openList, (t) => t.key)), [
    ["OPS-OPEN"], ["OPS-OPEN"], ["OPS-REOPENED", "OPS-UNKNOWN", "OPS-PARTIAL"],
  ]);
  assert.equal(result.snapshots.at(-2).openStateUnavailableCount, 3);
  assert.equal(result.snapshots.at(-1).openStateUnavailableCount, 1);
  const text = markdown.build({ project, mode: "run", result, selectedWeekIndex: 3, detailLevel: "summary" }).markdown;
  assert.match(text, /Unavailable unresolved-ticket state:\*\* 3 ticket\(s\)/);
});

test("Run signals undated closures in separate weekly and monthly coverage without adding dates or durations", async () => {
  const { metrics, markdown } = setup(day("2026-11-18"));
  const created = day("2026-11-16");
  const closing = day("2026-11-17");
  const dated = issue("OPS-DATED", created, "Closed", {}, [status(closing, "Investigating", "Closed")]);
  const doneNoDate = issue("OPS-DATELESS", created, "Closed", { resolutiondate: "invalid" });
  const monthlyOnly = issue("OPS-MONTHLY", day("2025-01-09"), "Investigating", { resolution: { id: "1" } });
  const partial = issue("OPS-PARTIAL", created, "Closed", {}, [status(closing, "Investigating", "Closed")], { isLast: false });
  const result = await metrics.analyzeRunProject({
    baseUrl,
    async searchAll(jql) {
      assert.match(jql, /resolution IS NOT EMPTY AND resolutiondate IS EMPTY/);
      return [dated, doneNoDate, partial, ...(jql.includes("created >=") ? [monthlyOnly] : [])];
    },
    async getChangelog() { throw new Error("Incomplete"); },
  }, project, {});
  assert.equal(result.undatedClosureCount, 2);
  assert.equal(result.monthlyFlow.undatedClosureCount, 3);
  assert.equal(result.openNow, 0);
  assert.equal(result.closedThisWeek, 1);
  assert.equal(result.avgResolutionCount, 1);
  assert.equal(result.avgResolutionHours, 24);
  assert.equal(result.monthlyFlow.months.at(-1).closed, 1);
  const text = markdown.build({ project, mode: "run", result, selectedWeekIndex: 4, detailLevel: "analysis" }).markdown;
  assert.match(text, /Weekly closures without a reliable date:\*\* 2/);
  assert.match(text, /Monthly closures without a reliable date:\*\* 3/);
  assert.doesNotMatch(text, /OPS-DATELESS|OPS-MONTHLY|approximated/);
});

for (const [month, date] of [[2, 29], [9, 25]]) {
  test(`Build Sunday counting windows use Europe/Paris local time at the ${month === 2 ? "spring" : "autumn"} DST change`, async () => {
    const local = (hour, minute = 0) => new Date(2026, month, date, hour, minute);
    const { metrics } = setup(new Date(2026, month, date + 2, 12));
    const weekStart = metrics.startOfWeek(local(9));
    const hours = (n) => n * 3600000;
    assert.equal(metrics.weekInstant(weekStart, hours(6 * 24 + 9)).getTime(), local(9).getTime());
    assert.equal(metrics.weekInstant(weekStart, hours(7 * 24)).getTime(), new Date(2026, month, date + 1).getTime());
    const tickets = [
      issue("OPS-EARLY", local(8), "Other", {}, [status(local(8, 59), "Other", "Ready"), status(local(9), "Ready", "Other")]),
      issue("OPS-START", local(8), "Ready", {}, [status(local(9), "Other", "Ready")]),
      issue("OPS-END", local(8), "Ready", {}, [status(local(10), "Other", "Ready")]),
    ];
    const result = await metrics.analyzeProject({
      baseUrl,
      async searchAll(jql) { return /WAS IN|CHANGED TO \("Ready"/.test(jql) ? tickets : []; },
    }, { ...project, waitingStatuses: ["Ready"], readyStatuses: ["Ready"] }, {
      engageDay: 6, engageStart: "09:00", engageEnd: "10:00",
      churnStartDay: 6, churnStartTime: "09:00", churnEndDay: 6, churnEndTime: "10:00",
    });
    assert.equal(result.throughputEngage.at(-2), 1);
    assert.equal(result.readyAdded.at(-2), 1);
  });
}
