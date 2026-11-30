"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function setup(pages) {
  const offsets = [];
  const context = vm.createContext({
    URL, AbortController, setTimeout, clearTimeout, btoa,
    async fetch(input) {
      const url = new URL(input);
      assert.equal(url.pathname, "/rest/api/3/issue/OPS-1/changelog");
      offsets.push(Number(url.searchParams.get("startAt")));
      const page = pages[offsets.length - 1];
      assert.ok(page, "unexpected changelog page request");
      return { ok: true, text: async () => JSON.stringify(page) };
    },
  });
  context.self = context;
  for (const file of ["jira", "metrics"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "lib", `${file}.js`), "utf8"), context);
  }
  const client = context.JKDJira.makeClient({ baseUrl: "https://sample.atlassian.net", email: "test@example.invalid", token: "fake" });
  return { offsets, client, metrics: context.JKDMetrics };
}

test("reads all explicitly non-final changelog pages even with no total", async () => {
  const { offsets, client } = setup([
    { isLast: false, values: [{ id: "1" }] },
    { isLast: true, values: [{ id: "2" }] },
  ]);
  assert.deepEqual(Array.from(await client.getChangelog("OPS-1"), (entry) => entry.id), ["1", "2"]);
  assert.deepEqual(offsets, [0, 1]);
});

test("rejects an empty non-final page or repeated records without retrying forever", async () => {
  for (const [second, message] of [
    [{ isLast: false, values: [] }, /non-final page was empty/],
    [{ isLast: false, values: [{ id: "1" }] }, /entry was repeated/],
    [{ isLast: true, startAt: 0, values: [{ id: "2" }] }, /expected offset 1/],
    [{ isLast: true, total: 3, values: [{ id: "2" }] }, /retrieved 2 of 3/],
  ]) {
    const { offsets, client } = setup([{ isLast: false, values: [{ id: "1" }] }, second]);
    await assert.rejects(client.getChangelog("OPS-1"), (error) => /changelog is incomplete/.test(error.message) && message.test(error.message));
    assert.deepEqual(offsets, [0, 1]);
  }
});

test("an incomplete dedicated changelog reaches Run coverage instead of being treated as complete", async () => {
  const { client, metrics, offsets } = setup([{ isLast: false, values: [] }]);
  const recent = new Date(Date.now() - 24 * 3600000).toISOString();
  client.searchAll = async () => [{
    key: "OPS-1", fields: { created: recent, status: { name: "Closed" }, resolution: null },
    changelog: { isLast: false, histories: [] },
  }];
  const result = await metrics.analyzeRunProject(client, { key: "OPS", doneStatuses: ["Closed"] }, {});
  assert.deepEqual(offsets, [0]);
  assert.equal(result.incompleteHistoryCount, 1);
  assert.equal(result.monthlyFlow.incompleteHistoryCount, 1);
  assert.equal(result.undatedClosureCount, 1);
});
