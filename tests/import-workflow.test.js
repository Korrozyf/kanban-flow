const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadImport() {
  const context = vm.createContext({});
  context.self = context;
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "import.js"), "utf8");
  vm.runInContext(source, context, { filename: "lib/import.js" });
  return context.JKDImport;
}

const connection = {
  baseUrl: "https://example.atlassian.net",
  email: "facilitator@example.com",
  token: "secret-token",
};

test("import does not commit when no complete JIRA connection is available", async () => {
  const importer = loadImport();
  let testCalls = 0;
  let commitCalls = 0;

  await assert.rejects(
    importer.verifyConnectionAndCommit(
      { baseUrl: connection.baseUrl, email: connection.email },
      async () => { testCalls += 1; },
      async () => { commitCalls += 1; }
    ),
    (error) => error.connectionFailure === true
  );
  assert.equal(testCalls, 0);
  assert.equal(commitCalls, 0);
});

test("import does not commit when JIRA rejects the effective connection", async () => {
  const importer = loadImport();
  let commitCalls = 0;

  await assert.rejects(
    importer.verifyConnectionAndCommit(
      connection,
      async () => {
        const error = new Error("Unauthorized");
        error.status = 401;
        throw error;
      },
      async () => { commitCalls += 1; }
    ),
    (error) => error.connectionFailure === true && error.status === 401
  );
  assert.equal(commitCalls, 0);
});

test("import commits only after JIRA verifies the effective connection", async () => {
  const importer = loadImport();
  const calls = [];
  const result = await importer.verifyConnectionAndCommit(
    connection,
    async (candidate) => {
      assert.equal(candidate, connection);
      calls.push("verified");
    },
    async (candidate) => {
      assert.equal(candidate, connection);
      calls.push("committed");
      return "saved";
    }
  );

  assert.deepEqual(calls, ["verified", "committed"]);
  assert.equal(result, "saved");
});
