/* Kanban Flow — safe settings import helpers */
(function (global) {
  "use strict";

  function hasCompleteConnection(config) {
    return ["baseUrl", "email", "token"].every((key) =>
      typeof (config && config[key]) === "string" && config[key].trim()
    );
  }

  async function verifyConnectionAndCommit(config, testConnection, commit) {
    if (!hasCompleteConnection(config)) {
      const error = new Error("A complete JIRA connection is required before importing settings.");
      error.connectionFailure = true;
      throw error;
    }
    if (typeof testConnection !== "function" || typeof commit !== "function") {
      throw new Error("The settings import handler is not configured correctly.");
    }

    try {
      await testConnection(config);
    } catch (cause) {
      const error = new Error("JIRA connection verification failed.");
      error.connectionFailure = true;
      error.status = cause && cause.status;
      throw error;
    }

    return commit(config);
  }

  global.JKDImport = { verifyConnectionAndCommit };
})(typeof self !== "undefined" ? self : this);
