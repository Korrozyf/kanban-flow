# Installation and updates (for users)

Kanban Flow is a browser extension. It works in **Chrome / Edge** and in **Firefox**.
Everything happens inside your browser: your JIRA credentials and your settings stay on
your machine, nothing is sent anywhere else.

> **About this project** — Kanban Flow is built and maintained by a Kanban facilitator,
> not a professional software developer. The code is written with the help of an AI coding
> agent, then reviewed and tested by the maintainer against real team needs. Expect
> pragmatic, purpose-built code rather than production-grade engineering: read it,
> question it, and open an issue if something looks wrong.

---

## 1. Download the latest version

Go to the **Releases** page of the repository and grab the file for the most recent
version:

| Browser | File to download |
|---|---|
| Chrome / Edge | `kanban-flow-<version>.zip` |
| Firefox | `kanban-flow-<version>.xpi` |

---

## 2. Install in Chrome or Edge

1. Unzip the `.zip` into a folder you will **keep** (for example
   `Documents\kanban-flow`). If you delete that folder, the extension disappears.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped folder.
5. The Kanban Flow icon appears in the toolbar. Pin it if you like.

> Chrome shows a "Disable developer mode extensions" banner on every start-up. That is
> expected for an extension installed outside the store: close the banner, the extension
> stays active.

## 3. Install in Firefox

Two cases, depending on how the version was published.

**a) The `.xpi` is signed** (recommended, see `docs/PUBLICATION.md`):

1. Open the `.xpi` file from Firefox (drag it into a window, or press `Ctrl+O`).
2. Confirm the installation. The extension is **permanent** and updates itself.

**b) The GitHub release `.xpi` is unsigned** — temporary testing only, valid until Firefox is closed:

1. Open `about:debugging#/runtime/this-firefox`.
2. **Load Temporary Add-on…** then select the `.xpi`.
3. After every Firefox restart you have to do it again **and re-import your settings**
   (see §5).

> Always use the `.xpi` for Firefox. The repository's root `manifest.json` is the
> directly loadable Chrome manifest; the build generates Firefox's
> `background.scripts` manifest inside the `.xpi`.

---

## 4. First-time setup

1. Right-click the icon → **Options** (or the ⚙ button in the dashboard).
2. Fill in:
   - **JIRA URL**: `https://your-company.atlassian.net` (only `https` addresses under
     `atlassian.net` are accepted — this is a safety net so your token can never be
     sent to another host)
   - **E-mail**: your Atlassian sign-in address
   - **API token**: create one at
     <https://id.atlassian.com/manage-profile/security/api-tokens> → *Create API token*.
     The token is stored locally in your browser.
3. Add your teams (JIRA project key, Build or Run mode). Workflow categories — Backlog,
   Waiting, Work in progress, and Workflow end — are shared by both modes; board statuses
   are derived from the three on-board groups. Build Committed throughput counts only
   Waiting and Work in progress, excluding Workflow end. JIRA issue types load automatically
   after the project key is entered. Workflow status choices load automatically for the selected
   project issue types; Build Lead/Cycle issue types and common start-status dropdowns
   load as you use those settings. Issue types and workflow/status-time selections use
   checkboxes; the Lead/Cycle start statuses are dropdowns. No manual load buttons or
   free-text type/status fields are required. This needs a valid JIRA connection and
   permission to browse the project.
4. **Save**, then open the dashboard.

Every setting is documented in the [README](../README.md). To know exactly what each
figure means — the JQL sent to JIRA, the calculation, and which setting changes it —
see the [metrics reference](METRICS.md). What the extension does with your API token,
what leaves the browser and what does not, is described in
[Security and data handling](../README.md#security-and-data-handling).

When exporting the dashboard as PNG/JPG, ticket lists are **collapsed by default**.
Tick *Include ticket lists* only when all recipients of the image are allowed to see
its ticket keys, summaries, assignees, statuses and dates. The JIRA URL, e-mail and API
token are never included in the image.

---

## 5. Back up / restore your settings

Use the **"Settings backup"** section of the options page:

- **Export** produces a JSON file. Choose which configured projects to include; global
  settings are always included, and **Select none** creates a global-settings-only file.
  The optional checkbox controls all three JIRA connection settings together: site URL,
  Atlassian e-mail, and API token. It is unchecked by default; any export containing the
  token must be treated like a password.
- **Import** tests the effective JIRA connection before changing or saving anything. If
  the file omits connection settings, the current URL, e-mail, and token must already
  form a working connection; that trio is preserved intact. If the file includes all
  three, those imported credentials are tested. A missing, incomplete, invalid, or
  unreachable connection leaves the current configuration unchanged. A fresh install
  therefore needs either valid credentials entered before import or an export that
  includes the connection settings.
- Older format-v4 exports remain supported. When their old token checkbox was unchecked,
  the URL and e-mail in the file are ignored as connection fields, and the current
  connection trio is preserved.

Export right after your initial setup: it saves you from re-entering everything after a
reinstall or a machine change. For a portable backup that restores a fresh install, opt
in to include all three connection settings and protect the resulting file accordingly.

---

## 6. Update

### The extension tells you when a new version exists

Kanban Flow checks the latest release published on GitHub (at browser startup and
when you open one of its pages; the answer is cached for 6 hours). When a newer
version is available you get an **amber dot**:

- on the extension icon in the toolbar — hover it to read the version;
- on the **⚙ Settings** button of the dashboard;
- next to **5. Updates** in the settings page.

That check only reads a public GitHub endpoint. It sends no account, no token and no
information about your JIRA site; as with any web request, GitHub still sees your IP
address.

### Assisted update (the easy path)

Settings → **5. Updates** → **⬇ Update now**. The right package for your browser is
downloaded and the steps to finish are displayed. The browser does not allow an
extension to install a package by itself, so the last two steps stay manual:
replace the files, then reload the extension.

↻ **Check for updates** forces an immediate check instead of using the cache.

### If you installed a signed `.xpi` in Firefox

Nothing to do: Firefox checks for new versions and updates automatically.

### Otherwise (Chrome, or unsigned Firefox)

1. Download the new package from **Releases**.
2. **Chrome**: unzip it **over** the existing folder (replacing the files), then go to
   `chrome://extensions` → **↻** button on the Kanban Flow card. Your settings are
   preserved: they are stored by the browser, not in the folder.
3. **Temporary Firefox**: reload the add-on and re-import your settings.

### Get notified of new versions

On the project's GitHub page: **Watch** → **Custom** → tick **Releases**. You will get an
e-mail for every publication.

What changes in each version is listed in [CHANGELOG.md](../CHANGELOG.md).

---

## 7. Troubleshooting

- **No data / 401 error**: invalid or expired API token, regenerate it.
- **403 or 404 error**: the JIRA URL or the project key is wrong.
- **Status-based counters stuck at 0**: verify that the project's intended statuses
  are selected in the correct **Workflow status setup** categories. Matching ignores case
  and surrounding spaces, but a different or misspelled status will not match.
- Anything else: open an **Issue** on the repository, stating your browser, the extension
  version and the error message (**never paste your API token**).
