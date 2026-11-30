/* Kanban Flow — JIRA Cloud REST API v3 client
 * Uses the modern /rest/api/3/search/jql endpoint (POST, nextPageToken).
 * Cross-origin requests go through thanks to the extension's host_permissions.
 */
(function (global) {
  "use strict";

  const TIMEOUT_MS = 20000;

  function normalizeBaseUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  /* Security: the site URL decides where the Basic credentials (e-mail + API
   * token) are sent. A typo, a pasted link from an e-mail, or a malicious
   * "settings" file could otherwise point the extension at any host, which
   * would leak the token in the Authorization header. We therefore only allow
   * what the manifest declares: https on an *.atlassian.net host. This also
   * rules out plain http (token in clear text) and javascript:/data: URLs. */
  function assertSafeBaseUrl(url) {
    const clean = normalizeBaseUrl(url);
    let u;
    try {
      u = new URL(clean);
    } catch (e) {
      throw new Error(
        "Invalid JIRA URL. Expected form: https://your-site.atlassian.net"
      );
    }
    const host = u.hostname.toLowerCase();
    const ok =
      u.protocol === "https:" && (host === "atlassian.net" || host.endsWith(".atlassian.net"));
    if (!ok) {
      throw new Error(
        "Refused JIRA URL: for your API token's safety, only " +
          "https://<your-site>.atlassian.net addresses are allowed."
      );
    }
    return clean;
  }

  function authHeader(email, token) {
    // btoa handles ASCII; encodeURIComponent+unescape for any UTF-8 characters
    const raw = `${email}:${token}`;
    let b64;
    try {
      b64 = btoa(unescape(encodeURIComponent(raw)));
    } catch (e) {
      b64 = btoa(raw);
    }
    return "Basic " + b64;
  }

  async function fetchJson(url, opts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, Object.assign({ signal: controller.signal }, opts));
      const text = await res.text();
      let body = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch (e) {
        body = text;
      }
      if (!res.ok) {
        const msg =
          (body && body.errorMessages && body.errorMessages.join(" ")) ||
          (body && body.message) ||
          (typeof body === "string" ? body.slice(0, 300) : "") ||
          `HTTP ${res.status}`;
        const err = new Error(`JIRA ${res.status} — ${msg}`);
        err.status = res.status;
        throw err;
      }
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  function makeClient(cfg) {
    // Throws before any credential is put in a request header.
    const baseUrl = assertSafeBaseUrl(cfg.baseUrl);
    const headers = {
      Authorization: authHeader(cfg.email, cfg.token),
      Accept: "application/json",
      "Content-Type": "application/json",
    };

    async function testConnection() {
      const url = `${baseUrl}/rest/api/3/myself`;
      return fetchJson(url, { method: "GET", headers, credentials: "omit" });
    }

    // Paginated search via /search/jql (POST). Retrieves all results.
    async function searchAll(jql, fields, expand) {
      const url = `${baseUrl}/rest/api/3/search/jql`;
      let nextPageToken = undefined;
      const issues = [];
      let guard = 0;
      do {
        const payload = {
          jql,
          fields: fields || ["created", "resolutiondate", "summary", "status"],
          maxResults: 100,
        };
        if (expand) payload.expand = expand;
        if (nextPageToken) payload.nextPageToken = nextPageToken;

        const body = await fetchJson(url, {
          method: "POST",
          headers,
          credentials: "omit",
          body: JSON.stringify(payload),
        });
        if (body && Array.isArray(body.issues)) issues.push(...body.issues);
        nextPageToken = body && body.nextPageToken ? body.nextPageToken : undefined;
        guard += 1;
      } while (nextPageToken && guard < 100);
      if (nextPageToken) {
        throw new Error(
          "JIRA search stopped before all results were retrieved (100-page safety limit). " +
          "Narrow the project, issue types, or Additional JQL and try again."
        );
      }
      return issues;
    }

    // Date of a ticket's FIRST comment (or null if none). Dedicated
    // endpoint, sorted by ascending date.
    async function getFirstCommentDate(issueKey) {
      const url = `${baseUrl}/rest/api/3/issue/${encodeURIComponent(
        issueKey
      )}/comment?maxResults=1&orderBy=created`;
      const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
      const list = body && Array.isArray(body.comments) ? body.comments : [];
      if (!list.length || !list[0].created) return null;
      return new Date(list[0].created);
    }

    // Full changelog of a ticket (dedicated endpoint, paginated via startAt/maxResults).
    async function getChangelog(issueKey) {
      const values = [];
      let startAt = 0;
      const maxResults = 100;
      const seenEntries = new Set();
      const incomplete = (reason) => new Error(`JIRA changelog is incomplete for ${issueKey}: ${reason}.`);
      for (let pages = 0; pages < 100; pages++) {
        const url = `${baseUrl}/rest/api/3/issue/${encodeURIComponent(
          issueKey
        )}/changelog?startAt=${startAt}&maxResults=${maxResults}`;
        const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
        if (!body || !Array.isArray(body.values)) throw incomplete("invalid page response");
        if (Number.isInteger(body.startAt) && body.startAt !== startAt) {
          throw incomplete(`expected offset ${startAt}, received ${body.startAt}`);
        }
        const page = body.values;
        for (const entry of page) {
          const identity = entry && entry.id != null ? `id:${entry.id}` : JSON.stringify(entry);
          if (seenEntries.has(identity)) throw incomplete("a changelog entry was repeated");
          seenEntries.add(identity);
          values.push(entry);
        }
        startAt += page.length;
        const total = Number.isInteger(body.total) && body.total >= 0 ? body.total : null;
        if (body.isLast === true) {
          if (total != null && startAt < total) throw incomplete(`retrieved ${startAt} of ${total} entries`);
          return values;
        }
        const pageSize = body.maxResults > 0 ? body.maxResults : maxResults;
        // An explicit non-final flag takes precedence over a missing or stale total.
        const hasMore = body.isLast === false || (total != null ? startAt < total : page.length >= pageSize);
        if (!hasMore) return values;
        if (!page.length) throw incomplete("a non-final page was empty");
      }
      throw incomplete("100-page safety limit reached");
    }

    // List of JIRA priorities, from HIGHEST to lowest (JIRA order).
    // Used to sort ticket lists by descending priority.
    async function getPriorities() {
      const url = `${baseUrl}/rest/api/3/priority`;
      const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
      const list = Array.isArray(body) ? body : (body && body.values) || [];
      return list.map((p) => p.name).filter(Boolean);
    }

    // Issue types available on a JIRA project, in the project's own order.
    // Used by the settings page so the user picks real type names instead of
    // typing them (no typo, no casing problem, no language problem).
    async function getIssueTypes(projectKey) {
      const url = `${baseUrl}/rest/api/3/project/${encodeURIComponent(
        String(projectKey || "").trim()
      )}`;
      const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
      const list = (body && Array.isArray(body.issueTypes) && body.issueTypes) || [];
      const names = [];
      for (const t of list) {
        if (!t || !t.name) continue;
        if (!names.includes(t.name)) names.push(t.name);
      }
      return names;
    }

    function normalizeProjectStatus(status) {
      const category = status && status.statusCategory || {};
      return {
        id: String(status && status.id || "").trim(),
        name: String(status && status.name || "").trim(),
        key: String(status && (status.key || status.self) || "").trim(),
        categoryKey: String(category.key || "").trim().toLowerCase(),
        categoryName: String(category.name || "").trim(),
      };
    }

    // Statuses available on a JIRA project, preserving their association with
    // each issue type. The Project statuses endpoint returns this relationship
    // and it must not be flattened before Settings can compute common statuses.
    async function getProjectStatusGroups(projectKey) {
      const url = `${baseUrl}/rest/api/3/project/${encodeURIComponent(
        String(projectKey || "").trim()
      )}/statuses`;
      const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
      const rawGroups = Array.isArray(body) ? body : [];
      return rawGroups.map((group) => {
        const issueType = group && group.issueType && typeof group.issueType === "object"
          ? group.issueType : group || {};
        const seen = new Set();
        const statuses = [];
        for (const raw of (group && group.statuses) || []) {
          const status = normalizeProjectStatus(raw);
          const key = (status.id || status.name).toLowerCase();
          if (!status.name || seen.has(key)) continue;
          seen.add(key);
          statuses.push(status);
        }
        return {
          issueTypeId: String(issueType.id || group && group.issueTypeId || "").trim(),
          issueTypeName: String(issueType.name || group && group.issueTypeName || "").trim(),
          statuses,
        };
      }).filter((group) => group.issueTypeName || group.issueTypeId);
    }

    // Compatibility wrapper: callers that only need a project-wide display
    // list can still request a de-duplicated list, while duration Settings use
    // getProjectStatusGroups() to retain issue-type applicability.
    async function getProjectStatuses(projectKey) {
      const groups = await getProjectStatusGroups(projectKey);
      const names = [];
      const seen = new Set();
      for (const group of groups) {
        for (const status of group.statuses || []) {
          const key = status.name.toLowerCase();
          if (!seen.has(key)) { seen.add(key); names.push(status.name); }
        }
      }
      return names;
    }

    // List of JIRA fields (system + custom).
    async function getFields() {
      const url = `${baseUrl}/rest/api/3/field`;
      const body = await fetchJson(url, { method: "GET", headers, credentials: "omit" });
      return Array.isArray(body) ? body : [];
    }

    // Id of the "story points" field. This is a custom field whose id varies
    // from one JIRA site to another (customfield_100xx), and whose name
    // differs between team-managed projects ("Story point estimate") and
    // company-managed projects ("Story Points"). Detected by name.
    async function findStoryPointsField() {
      const fields = await getFields();
      const norm = (s) => String(s || "").trim().toLowerCase();
      const wanted = [
        "story points",
        "story point estimate",
        "points de story", // French-localized JIRA field label; keep as a matching alias.
        "story point",
      ];
      for (const w of wanted) {
        const hit = fields.find((f) => norm(f.name) === w);
        if (hit && hit.id) return hit.id;
      }
      const loose = fields.find((f) => /story\s*point/i.test(f.name || ""));
      return loose && loose.id ? loose.id : null;
    }

    return {
      baseUrl,
      testConnection,
      searchAll,
      getChangelog,
      getFirstCommentDate,
      getPriorities,
      getIssueTypes,
      getProjectStatusGroups,
      getProjectStatuses,
      getFields,
      findStoryPointsField,
    };
  }

  global.JKDJira = { makeClient, normalizeBaseUrl, assertSafeBaseUrl };
})(typeof self !== "undefined" ? self : this);
