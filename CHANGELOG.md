# Changelog — Kanban Flow

## 1.49.0

### Keep period changes separate and make coverage explicit

- Apply saves only analysis-period preferences and reloads the latest teams and JIRA
  connection before analysis. Existing preferences and configuration backups still work.
- Build delivery and closed Epic Lead Time queries include bounded resolution-date
  candidates. A usable Done transition takes priority; the fallback requires a currently
  Done issue and the final closing date must fall inside the loaded weeks.
- Run reconstructs the resolution field at historical cut-offs. Unknown states are
  reported and excluded from unresolved stock rather than treated as unset.
- Weekly and monthly Run coverage report currently closed candidates without a reliable
  date. No date or duration is invented, and these tickets do not enter dated closures.
- Build counting windows follow local wall-clock time through daylight-saving changes.
  Changelog pagination follows explicit non-final pages and flags stalled histories.
- Pull requests, pushes to `main`, and release builds run regression tests and exercise
  the actual packages in isolated browsers with simulated JIRA responses.
- **Firefox asset:** the GitHub `.xpi` is unsigned and intended for temporary testing
  through `about:debugging`. It does not install permanently in standard Firefox.

## 1.48.0

### Include and verify JIRA connection settings in configuration backups

- Replace the API-token-only export checkbox with an opt-in for the complete JIRA
  connection trio: site URL, Atlassian e-mail, and API token. When unchecked, none of
  these values are written to the export file.
- Require a complete effective JIRA connection before importing. If the file omits the
  trio, reuse the current one; if it includes the trio, use the imported one.
- Test the effective connection against JIRA before applying or saving any imported
  setting. Missing, incomplete, rejected, or unreachable connections leave the current
  configuration unchanged and show a targeted error.
- Continue to accept format-v4 exports; a legacy file with its token omitted is treated
  as omitting the whole connection trio.
- Add tests for connection inclusion, legacy-file compatibility, missing/partial
  credentials, and commit-only-after-success import behavior; update backup guidance.
- Also includes the previously unpublished 1.47.1 fixes for Cycle Time aggregation labels,
  invalid Run resolution durations, sample-size reporting, and stale dashboard refreshes.

## 1.47.1

### Verify duration aggregates and keep their visuals current

- Keep the configurable median/average choice scoped to weekly Cycle Time; the returned
  weekly Lead Time series remains an arithmetic mean.
- Label the selected Cycle Time statistic in the dashboard chart and Markdown exports.
- Exclude missing, invalid, or negative created-to-closed durations from Run's average;
  retain valid zero-hour durations and keep the sample count aligned with the mean.
- Show current and comparison sample sizes for Run average resolution time in the dashboard
  and Markdown export.
- Clear stale results and export actions when a refresh cannot run, and ignore stale
  overlapping analysis responses.
- Add regression coverage for aggregation semantics, JIRA data edge cases, and render/export
  labelling.

## 1.47.0

### Make settings backups reliable and selectable by project

- Add an export checklist for saved projects; global settings are always included, while
  users can choose which projects to include (or export global settings only).
- Save an imported configuration before any JIRA catalog lookup. A fresh installation can
  now restore the complete export even before its API token is re-entered; imported
  issue-type and workflow selections remain visible as unverified until JIRA can confirm
  them.
- Add regression coverage for global settings, every current per-project setting,
  token privacy/preservation, and project-filtered exports.
- Rename the Run stock KPI to **Unresolved tickets**, add the subtitle **On board + backlog**,
  and update the live comparison note, Markdown exports, and metric documentation.

## 1.46.2

### Add breathing room to image exports

- Add a 10 CSS-pixel margin on all four sides of PNG and JPG exports, scaled with the
  capture resolution so dashboard edges and tables no longer sit flush against the image.
- The margin is added to the export canvas only; the on-screen dashboard is unchanged.

## 1.46.1

### Documentation language consistency

- Reworded the metrics reference to describe the French-localized JIRA Story Points field without embedding French prose in the English documentation. The exact localized field-name alias remains in the matcher so it continues to work with French JIRA sites.

## 1.46.0

### Add a year-over-year monthly Run flow chart

- Added a Run chart showing tickets opened (created) and closed for January through the
  current calendar month, alongside the same months in the previous year.
- Completed months compare full calendar months. The current month is compared month-to-
  date using the same elapsed duration last year, capped at the previous month's end.
- The monthly chart uses the existing Run scope: project key, Run labels, Issue types
  counted, and Additional JQL. Its separate candidate query is independent of the weekly
  period selection; date-based branches use monthly bounds, while the current-Done fallback
  remains unbounded so tickets without a usable closing event can be dated closed at now.
  Overlapping search results are deduplicated before full changelogs are fetched.
- Added a concise monthly series to local Markdown exports and documented the query,
  scopes, month boundaries, and comparison behavior.
- Validated project keys before interpolating them into any JQL builder, preventing a
  malformed/imported key from escaping the selected project scope.
- Isolated monthly-query failures from weekly Run analysis. If JIRA rejects the optional
  query or its 100-page safety limit is reached, weekly results remain available and the
  monthly panel/export clearly reports that the comparison could not be loaded.

## 1.45.4

### Cumulative highlights since the last published release (v1.31.0)

The detailed version-by-version entries below cover the unpublished local work from
v1.32.0 through v1.45.4. Version 1.34.x was an experimental local build and is
intentionally skipped.

- Expanded Build and Run analysis with status-time insights, historical Run snapshots,
  configurable analysis periods, and an Epic-specific Lead Time overview.
- Added per-team Lead/Cycle Time types and start statuses, Lead Time fallback handling,
  and shared JIRA-backed workflow settings across Build and Run.
- Refined Committed throughput eligibility and time-window boundaries, and improved
  JIRA history completeness checks and analysis performance.
- Added privacy-conscious local Markdown and image exports, with controls over whether
  ticket details are included; improved accessibility and settings guidance.
- Updated Chrome/Edge and Firefox packaging, release automation, and documentation.

### Ignore trailing Additional JQL ordering safely

- Additional JQL now removes only a trailing, top-level `ORDER BY` before the extension
  adds its own deterministic sort. Existing filters, Atlassian account IDs, quoted
  literals, and nested expressions are preserved.
- Clarified in Settings that a trailing `ORDER BY` is accepted but ignored.

## 1.45.3

### Use dedicated Epic queries for the Build Lead Time overview

- Added separate closed-Epic and open-Epic JQL queries scoped to the configured JIRA
  project and the Epic issue type. These queries intentionally bypass project-level
  **Additional JQL** and **Issue types counted**, preventing those shared filters from
  removing all Epics from the Lead Time overview.
- The team's separate **Lead Time issue types** selection and Lead duration settings are
  still applied locally. Epic-query results feed only the Lead Time overview; they do not
  affect delivered or committed throughput, story points, Cycle Time, or the completed-
  ticket table.
- Updated dashboard wording, JQL transparency, Markdown export, README, and metric
  reference to describe the Epic-only overview and its query scope.

## 1.45.2

### Prevent hidden ticket-list content from leaking into image exports

- Prepare the export-only DOM clone explicitly: ticket lists are opened there when
  **Include ticket lists** is selected, and their content is removed from the clone
  otherwise. This avoids partial rendering of closed native `<details>` panels by
  html2canvas and keeps the live dashboard's list state unchanged.
- Let html2canvas measure the prepared clone's height so included tables fit and
  excluded lists do not leave excess blank space. No metrics or settings changed.

## 1.45.1

### Settings accuracy and code-audit improvements

- Updated the Run mode description to match the current open/closed/created metrics and
  average resolution-time indicator. Clarified that Lead/Cycle start statuses are
  dropdowns, while JIRA-backed issue-type, workflow, and status-time choices use checkboxes.
- Corrected the stability-threshold explanation and preserved a configured 0% value when
  saving Settings; values are constrained to the documented 0–100% range.
- Updated the README, installation guide, and metrics reference to match the controls.
- Build date reconstruction now uses the fetched authoritative changelog when available,
  and reuses its parsed status events rather than sorting the same history twice.
- Rejected incomplete JIRA search/changelog pagination instead of silently treating
  truncated results as complete. Run snapshot analysis precomputes field-change timelines,
  status-time aggregation counts segments in one pass, and per-issue changelog/comment
  lookups use a small bounded concurrency of three.
- No metric definitions or configuration keys changed.

## 1.45.0

### Restrict Committed throughput to Waiting and Work in progress

- Corrected the committed snapshot query to use only the configured **Waiting** and
  **Work in progress** statuses. **Workflow end** remains part of the broader board set
  for other purposes but can no longer inflate Committed throughput.
- Added a local selected-issue-type check as a safeguard alongside the JIRA query filters
  for project key, **Issue types counted**, and **Additional JQL**.
- Fixed changelog selection so a fetched complete/paginated history takes precedence over
  a truncated changelog embedded in the search response; committed windows now replay the
  authoritative event sequence.
- Clarified the eligible statuses and query scope in Settings, the dashboard, Markdown
  export, README, and metric reference. Configurable day/start/end bounds remain
  inclusive-start and exclusive-end.

## 1.44.0

### JIRA-backed checkbox settings and committed-throughput correction

- Replaced free-text issue-type and status inputs with checkboxes populated from each
  team's JIRA project and selected issue types. Added an explicit **All project issue
  types** checkbox; the hidden configuration arrays and empty-means-all semantics remain
  compatible. Ordered status-time chart choices follow selection order.
- Made workflow-category assignments mutually exclusive: once a status belongs to
  Backlog, Waiting, Work in progress, or Workflow end, it is disabled in the other groups.
  Lead/Cycle issue-type and start-status controls remain independent of workflow categories;
  without an explicit Cycle start status, Cycle Time now begins at issue creation rather
  than inheriting Work in progress statuses.
- Renamed the counting-window labels to **Start time**, **End time**, and
  **Additions / removals — day**.
- Fixed committed-throughput snapshots to exclude tickets before their creation date,
  honor the configured half-open `[start, end)` window, and avoid asserting historical
  status when the JIRA changelog is incomplete. The dashboard/export report excluded
  unverifiable candidates; carryover tickets may still count in each week they remain on
  the board during its configured window.
- Updated the settings guide, README and metric reference. No JIRA metric scopes or
  configuration keys were renamed.

## 1.43.0

### Shared workflow categories for Build and Run

- Added one shared per-team workflow setup for both modes: Backlog, Waiting, Work in
  progress, and Workflow end. Removed the separate Run-only closing/backlog fields and
  the old Build-only board/WIP configuration.
- Derived board statuses from the union of Waiting, Work in progress, and Workflow end.
  Build committed-throughput and board-flow signals now use this shared board set; Run
  closure and backlog classification use the same shared workflow groups.
- Added automatic JIRA status choices for the shared categories and ordered status-time
  lists, scoped to selected issue types, while keeping editable text inputs as a fallback.
- Migrated existing Board statuses into Waiting, except names already configured as Work
  in progress or Done. Export/import format 4 stores the new category and remains
  compatible with older exports.
- Updated README and metric reference. No Lead/Cycle or Run metric formulas changed.

## 1.42.0

### Automatic JIRA choices and clearer Settings validation

- Removed the manual **Load types from JIRA** and **Load common statuses from JIRA**
  buttons. Issue types now load after a project key is entered or an issue-type field is
  used; workflow groups load automatically when Lead/Cycle choices are needed.
- Lead and Cycle status lists refresh automatically after their selected issue types
  change and continue to offer only statuses common to all selected types. Choices are
  cached per team and connection and refreshed when the project key or connection changes.
- Saving configured Lead/Cycle settings now performs any missing JIRA retrieval itself,
  so users no longer need to load types or statuses manually before saving.
- Replaced the single-line Save error with a prominent accessible error panel, one issue
  per line. Automatic lookup errors now explain that the JIRA connection, project key
  and project permissions should be checked.
- Updated the README, installation guide and metrics reference for the automatic loading
  behavior. No metric formulas or configuration keys changed.

## 1.41.0

### Period-based Lead Time overview

- Replaced the weekly Lead Time chart and week-scoped Lead Time card with three
  period-based indicators: the latest matching ticket closed in the observed period,
  the arithmetic mean Lead Time of matching tickets closed in that period, and the
  growing arithmetic mean for matching tickets currently outside JIRA's Done category.
- Repurposed the Lead Time KPI card to show the observed-period mean. The former chart
  area now shows the latest closure and growing open-ticket mean alongside it, avoiding
  a duplicate average display.
- Added a separate JQL request for current open Lead Time tickets; it respects project
  issue-type scope, Lead issue-type filters and Additional JQL, and does not alter
  throughput or weekly closure counts.
- Growing durations use the configured Lead start status, exclude all Done-category
  intervals, and apply the existing common non-Done fallback from creation when enabled.
  Incomplete histories remain unavailable and are excluded from averages.
- Updated the local Markdown export, README and metric reference to distinguish the
  observed-period Lead Time summary from weekly Cycle Time and trends.

## 1.40.0

### Thematic Settings sections for teams and projects

- Grouped each team's settings into clearly separated sections: project and ticket scope,
  shared board settings, Build settings, and Run settings.
- Split Build and Run settings further by theme, including workflow status setup,
  Lead/Cycle Time, story points, ticket labels and priorities.
- Added visible section borders, accent markers, and dividers to improve scanning while
  preserving the existing settings controls and saved configuration format.

## 1.39.0

### Lead Time fallback for tickets that skip the start status

- Added a per-Build-team Lead Time setting, enabled by default, to handle tickets that
  close without ever entering the configured Lead start status.
- The fallback uses the common non-Done statuses loaded for all selected Lead issue types
  and sums their reconstructed time from creation to the final (last) Done-category entry.
- Cycle Time is unchanged and still requires its configured start status when explicitly
  configured.
- Dashboard details and Markdown exports identify values obtained through the Lead fallback;
  incomplete histories remain unavailable rather than being reported as zero.
- Existing configurations migrate with the fallback enabled by default; the setting can be
  disabled explicitly in the Lead Time section.

## 1.38.1

### Settings team header layout

- Added a visible **Team name** label matching the other Settings field labels.
- Moved the team remove button to the top-right of each team settings box.

## 1.38.0

### Project-specific Lead Time and Cycle Time start boundaries

- Replaced the ambiguous Lead/Cycle status-inclusion UI with independent start-status settings for every Build team.
- The issue-type loader reads the types available on the team's configured JIRA project; separate status buttons read the project's issue-type-to-status groups.
- Status choices are intersected across the selected issue types. Save is blocked when no common non-closing status exists, when choices have not been loaded, or when no valid common start status is selected.
- Lead Time and Cycle Time can use different start statuses. The start transition is included; time before it is excluded; all JIRA green Done-category intervals are excluded until the closing boundary.
- Tickets that never reach their configured start status are excluded from that metric, without a creation fallback. Incomplete histories remain explicitly unavailable.
- Build analysis uses the project's Done status category as the authoritative closing configuration, with saved `doneStatuses` names retained as an offline compatibility fallback.
- JIRA workflow groups are preserved instead of flattening statuses across issue types. Configuration exports use format 3; format-2 imports remain supported.

## 1.37.0

### Per-team Lead Time and Cycle Time filters

- Moved Lead Time and Cycle Time issue-type and status filters into each Build team.
- The JIRA choice loader now queries only that team's project, so the selectable types
  and statuses match its configured project key instead of a cross-team union.
- Migrated existing 1.36.0 global filters by copying them to every Build team, preserving
  their effective scope. New settings backups use export format 2; older exports remain
  importable and are migrated automatically.

## 1.36.0

### Configurable Lead Time and Cycle Time

- Added independent Lead Time and Cycle Time filters for optional issue types and statuses.
- Selected statuses now use actual time reconstructed from JIRA status transitions between ticket creation and closing; empty lists preserve the previous all-types/all-statuses calculations.
- Added JIRA-assisted loading of available issue types and statuses across configured Build teams, with editable comma-separated fallback fields.
- Made filtered scope and excluded/unavailable ticket values explicit in the Build dashboard and local Markdown export.

Semantic versioning: `MAJOR.MINOR.PATCH`.

- **MAJOR**: breaking compatibility change (existing config must be redone).
- **MINOR**: new feature or change in calculation rule.
- **PATCH**: bug fix, no rule or screen change.

## 1.35.3

### Status-time alert bars

- Moved the red dashed threshold marker from the full status category to the exact
  bar that exceeds two days.
- Applied the marker independently to the blue observed-period bar and the purple
  selected-week bar. The `⚠` status label appears when either displayed average is
  strictly above two days, including for Board statuses.

## 1.35.2

### Status-time alert marker fix

- Fixed the missing visual alert marker in the **Average time by status** chart.
  A status whose observed-period average is strictly above two days now has both a
  red dashed category outline and an explicit `⚠` label, including Board statuses.
  The marker is independent of the grey Board-category treatment and is also
  described in the chart's accessible text.

## 1.35.1

### Status-time alert correction

- Applied the observed-period average-time alert consistently to **every** configured
  status, including Board statuses. The Board marker remains a neutral category cue;
  it no longer suppresses an alert when its observed-period average is strictly above
  two days.
- Updated the Build and Run legends, SVG descriptions, Markdown export and
  documentation accordingly.

## 1.35.0

### Status-time analysis refinement

- Removed the **Cumulative time by status** chart from Build and Run dashboards and
  from the local Markdown export.
- Changed **Average time by status** into a grouped comparison chart: the observed
  analysis-period average is displayed next to the average for the selected week.
  Selected-week averages are calculated locally from the already loaded changelog
  intervals; no additional JIRA request is made.
- Configured statuses remain visible when no interval is observed in the selected
  week, with an unavailable value (`–`) rather than a misleading zero.
- Clarified the Board-status treatment with an explicit `(Board)` label and a neutral
  grey patterned category marker, visually distinct from the blue observed-period
  and purple selected-week series. Board statuses remain excluded from the > 2 days
  alert.
- The version intentionally skips the retired local 1.34.x experimental builds so
  different archives are never distributed under the same version number.

## 1.33.0

### Status-time analysis

- Added an ordered, per-team **Kanban flow statuses** setting for both Build and Run.
  It is used to reconstruct status intervals from complete JIRA changelogs; closing
  statuses are automatically omitted if entered by mistake.
- Added **Cumulative time by status** and **Average time by status** charts to both
  dashboards. They aggregate the entire loaded analysis period, independently of
  Week's KPIs, and clip every interval to that period.
- Reopened tickets are measured again after they return from a closing status. Statuses
  with no observed duration are hidden; incomplete changelogs and unknown initial
  statuses are disclosed rather than guessed.
- Board statuses remain visible with a distinct patterned treatment but are excluded
  from the average-time alert. A non-board status averaging strictly more than two days
  receives a labelled alert with an accessible chart description.
- Added the same status-time table to local Markdown exports. It contains aggregate
  values only and does not add ticket descriptions or any new network request.

## 1.32.0

### Local Markdown export for AI analysis

- Added mode-specific **Download Markdown** and **Copy Markdown** controls to the
  dashboard. They export only the mode currently displayed, without another JIRA call.
- Added the privacy-preserving **Markdown: Summary** level (default): team and period
  metadata, Week's KPIs, trends, weekly series and interpretation notes, with no
  individual ticket rows.
- Added the explicit **Markdown: Analysis-ready (ticket lists)** level. It includes
  the displayed Build completed-ticket list or the five Run ticket lists, including
  labels and historical `Unavailable` values where appropriate.
- Markdown is built and downloaded/copied entirely in the browser. It never contains
  JIRA descriptions, the JIRA URL, e-mail or API token.

## 1.31.0

### Ticket labels in Build and Run lists

- Added a **Labels** column immediately after **Summary** to every Build and Run ticket
  list: completed, highest-priority, unassigned, board, backlog and closed tickets.
- Labels are requested with the analysis data and rendered as escaped, wrapping chips;
  tickets without labels display an em dash.

## 1.30.2

### Analysis period terminology and placement

- Moved the shared **Start date** from Settings to the **Analysis period** controls in
  both Build and Run. Editing it in either mode mirrors the value in the other; it is
  saved when **Apply** is pressed.
- Renamed the visible **Complete** period to **Since start date**. Its calculation and
  52-week cap are unchanged; **Last weeks** remains unchanged.
- Renamed the visible **Reference week** control to **Week's KPIs**. Its local KPI,
  trend and ticket-list behaviour is unchanged.
- Settings now preserves the shared start date while editing unrelated settings, without
  displaying a duplicate field.

## 1.30.1

### Browser-specific background manifests

- Fixed the Chrome Manifest V3 warning: `background.scripts` is no longer present in
  the repository manifest or the Chrome package. Chrome now receives only
  `background.service_worker`.
- The build now generates a Firefox-specific manifest for the `.xpi`, containing
  `background.scripts` without Chrome's `background.service_worker`.
- Added build-time validation that rejects incompatible background keys in either
  package, preventing this cross-browser packaging regression from recurring.
- The Chrome package also omits Firefox-only `browser_specific_settings`; the Firefox
  package retains the Gecko add-on id and minimum version.

## 1.30.0

### Selectable analysis periods and reference weeks

- Added independent **Last weeks / Complete** period controls for Build and Run.
  Changes are intentionally deferred until **Apply** is pressed and each mode remembers
  its own preference.
- **Last weeks** always loads the current week plus the four previous weeks. **Complete**
  starts on the configured start-date week and loads at most the first 52 weeks; the
  dashboard announces the exact range, missing start dates and any truncation.
- Added an accessible **Reference week** selector. KPI cards, trends, flow signals and
  ticket lists update locally from the loaded result without a new JIRA request. The
  last loaded week is selected after Apply, and the first week has no comparison.
- Complete charts use an intrinsic minimum width and keyboard-focusable horizontal
  scrolling. The selected week and the true current week have separate visual and text
  encodings, so a historical selection is never described as current.

### Historical Run snapshots

- Run analysis now precomputes one snapshot per loaded week. Past snapshots use the
  week's end as their cut-off; the current week uses now.
- Open/backlog stock includes tickets created before the loaded range when they were
  still open at the cut-off. Created and closed flows and average resolution time stay
  attached to their event week.
- Status/backlog membership, assignee and priority are reconstructed from changelogs.
  Incomplete history is explicitly shown as unavailable rather than silently replaced
  with the current JIRA value; current `updated` timestamps are likewise not presented
  as historical activity.
- Highest-priority first-comment dates are fetched once for the union of relevant
  tickets and reused by every local snapshot.
- Current-week Run trends retain same-elapsed-duration comparisons; selected past weeks
  compare complete weeks.

### Query and documentation updates

- Run JQL now retrieves pre-window open stock and closing-status transitions while
  retaining an exclusive upper creation bound for anchored Complete ranges.
- Settings hints, README and the metrics reference now document period selection,
  truncation, historical cut-offs and reconstruction limits.

## 1.29.0

### Privacy-preserving image export

- Ticket tables are now **collapsed by default** in PNG/JPG exports. Previously,
  `lib/export-image.js` silently opened every `<details>` element, so an image could
  disclose ticket keys, summaries, assignees, statuses and dates that were not visible
  when the user clicked Export.
- New explicit **Include ticket lists** checkbox in the dashboard toolbar. Selecting it
  preserves the former full-detail export; leaving it clear exports metrics, charts and
  list headings/counts only. The DOM state is restored after capture in both cases.
- README and installation guidance now describe the exact contents and privacy trade-off
  instead of claiming that an export contained only what was on screen.

### Accessibility and interface quality

- SVG charts now expose a programmatic title and a complete text alternative containing
  every series, period and value (`role="img"` + `aria-labelledby`).
- Dashboard and settings results use polite live regions; dashboard errors switch to an
  alert so asynchronous failures are announced immediately.
- Every cloned team field now has a unique `label` / control association and help text is
  connected with `aria-describedby`; remove buttons have an explicit accessible name.
- Ticket links remain visibly underlined, responsive layouts no longer overflow narrow
  screens, and both pages honour `prefers-reduced-motion`.
- Dashboard error text now uses the accessible red text token (`#f87171`): the previous
  `#ef4444` reached only 4.35:1 on the panel, just below WCAG AA.
- Corrected the trend tooltip, which still described the obsolete "last two complete
  weeks" rule, and changed the last French duration suffix (`j`) to English (`d`).

### Security, reliability and maintainability

- The update checker now caches failed checks for the same 6-hour period as successful
  checks. Opening several extension pages during a GitHub outage no longer repeats the
  request or needlessly consumes the anonymous rate limit; the manual check still
  bypasses the cache.
- Release download links now require the exact `github.com` host rather than accepting
  arbitrary subdomains.
- Every third-party GitHub Action in the release workflow is pinned to an immutable
  commit SHA, and the job has a 10-minute timeout.
- Full review found no critical or high-severity issue and no JIRA credential leak. No
  metric formula, JQL query, permission or settings format changed.

## 1.28.1

### Text contrast raised to WCAG AA
An accessibility audit of the rendered pages found several text/background pairs
below the AA threshold (4.5:1 for normal text, 3:1 for large text). No calculation
rule, screen layout or setting changed — only colors.

- **Links in the settings page.** The two links of the *Updates* section had **no
  color rule at all**, so they fell back to the browser default `#0000EE` on a dark
  panel: **1.7:1**, effectively unreadable. A base `a` rule now applies to every
  link in both pages (`--link: #93c5fd`, **8.0:1** on the darkest background).
  Inline links are also **underlined**: color alone must never carry the
  information that something is a link (WCAG 1.4.1).
- **Secondary text** (`--muted`) lightened from `#8b98a9` to `#9aa9bb`. The old
  value failed on tinted backgrounds (badge on its own tint: 4.29:1) and for the
  card sub-headings rendered at 80% opacity (4.43:1). Now ≥ 4.9:1 everywhere.
- **Settings hints** (`small.hint`) used a hard-coded `#64748b`: **3.05:1**. They
  now use `--muted`.
- **Primary button**: light text on `#3b82f6` was **3.11:1**. The button surface is
  now `--accent-strong: #2563eb` with white text (**5.2:1**), hover `#1d4ed8`.
  `--accent` is kept for borders and fills, which only require 3:1.
- **Red as text** (`.trend.bad`, "remove team" button, connection error) moved to a
  new `--bad-text: #f87171` (**4.7:1** on the trend tint, against 3.7:1 before).
  `--bad` is unchanged for dots and borders, where 3:1 applies.
- **Visible focus** (WCAG 2.4.7): text fields no longer drop the native outline
  without a replacement — they get a blue focus ring, and buttons, links and
  selects get a `:focus-visible` outline in both pages.

Verified with a contrast audit run in a real Chromium against the rendered pages
(settings, dashboard build, dashboard run, and the "window entirely in the past"
styling): every visible text node walks its ancestor chain to resolve the effective
background, including alpha layers and inherited opacity. 11 checks, 0 failures.

## 1.28.0

### Update notification and assisted update
The extension is installed manually, so the browser never updates it. It now tells
you when a newer release exists instead of letting you run an old version silently.

- **Version check** against the latest GitHub release
  (`GET https://api.github.com/repos/Korrozyf/kanban-flow/releases/latest`). Runs at
  browser startup, at install/update, and when the dashboard or the settings page is
  opened. The result is cached for 6 hours because the anonymous GitHub API is rate
  limited to 60 requests per hour and per IP.
- **Dot on the extension icon** (amber badge) plus the new version in the icon
  tooltip.
- **Dot on the ⚙ Settings button** of the dashboard, with the version in its tooltip
  and a screen-reader-only "Update available" label: the information is never carried
  by colour alone.
- **New settings section "5. Updates"**: installed version, ↻ *Check for updates*
  (forces a fresh check), and **⬇ Update now**. Neither Chrome nor Firefox allows an
  extension to install a package by itself, so *Update now* downloads the asset
  matching the browser (`.zip` on Chrome/Edge, `.xpi` on Firefox) and reveals the
  remaining manual steps, including a button that opens `chrome://extensions` /
  `about:debugging`.
- **Failure handling**: on a network error or a GitHub rate limit, the last known
  version is kept, the error is displayed in the settings page, and no update is ever
  claimed.

### Security
- The GitHub call carries **no credentials** (`credentials: "omit"`, no
  `Authorization` header, no query string) and nothing about the user or their JIRA
  site is sent.
- Release payloads are treated as untrusted input: the tag must match a plain dotted
  version, and a download URL is kept only when served by `https://github.com`
  (rejects `http://`, other domains, and look-alikes such as `github.com.evil.com`).
- New host permission `https://api.github.com/*` — the only addition, and it is
  limited to the public releases endpoint.

### Files
- New `lib/update.js` (checker + cache), `background.js` extended with the badge and
  a `jkd-update-check` message handler.
- README: new "Update notification" section, security section and permission list
  updated. `docs/INSTALLATION.md`: new update section.

## 1.27.0

### Security review (hardening)
Full read-through of the add-on looking for secret exposure. No leak was found — the
API token was never logged, never sent anywhere but JIRA, and never included in the
image export or in the settings export unless explicitly requested. Three hardening
measures were added anyway.

- **JIRA site URL allow-list**: the URL is now validated **before** any request is
  built. Only `https://` addresses on an `atlassian.net` host are accepted; `http://`
  (token in clear text), any other domain (token exfiltration) and `javascript:` /
  `data:` schemes are refused with an explicit message. This matches what the manifest
  declares in `host_permissions`, so no working setup is affected — but a typo, a link
  pasted from a phishing e-mail or a tampered settings file can no longer point the
  extension, and your credentials, at another host.
- **HTML escaping of ticket keys and links** in every table. Summaries, statuses,
  priorities and assignee names were already escaped; keys and `href` values were
  interpolated raw. JIRA keys cannot realistically contain markup, but the value is
  built from the configured site URL, so it is now escaped too.
- **Explicit content security policy** for extension pages
  (`script-src 'self'; object-src 'self'`). This is already the Manifest V3 default;
  stating it makes the intent auditable and immune to a default change.

Verified: `lib/html2canvas.min.js` is **byte-identical** to the upstream html2canvas
1.4.1 release (sha256 `e87e5507…eab8cb`); the Git history contains no token or key;
requested permissions remain `storage` + `https://*.atlassian.net/*` with no content
script; requests keep `credentials: "omit"`, so JIRA session cookies are never used.

### Documentation
- New README section **Security and data handling**: where the token is stored (and
  that `storage.local` is not encrypted), where it is sent, what leaves the browser
  (nothing but JIRA calls — no telemetry, no third-party script), permissions,
  handling of untrusted JIRA content, what the exports do and do not contain, and
  recommended token practice.
- README: `GET /rest/api/3/project/{key}` added to the list of endpoints used (issue
  type loading on the settings page); **Issue types counted** added to the feature list
  (it was only documented in the configuration walkthrough).
- `docs/INSTALLATION.md`: the URL allow-list is mentioned where the URL is entered, and
  the security section is linked from the setup step.

## 1.26.3

### Packaging
- **The `docs/` folder is now shipped inside the distributed packages** (`.zip` and
  `.xpi`). A user who only has the archive can read the full documentation offline:
  `docs/INSTALLATION.md`, `docs/METRICS.md` and `docs/PUBLICATION.md`. The links from
  `README.md` to `docs/*.md` now resolve inside the unpacked folder, not only on GitHub.
- `docs/updates.json` stays out of the package: it is a maintainer template (Firefox
  self-hosted update manifest), not user documentation.
- No code, screen or calculation rule changed.

## 1.26.2

### Documentation
- **New `docs/METRICS.md`: full reference of the queries and calculations behind every
  indicator**, in build and in run. For each indicator: the exact JQL sent to JIRA
  (with both-sided bounds and the optional issue-type / additional-JQL clauses), the
  fields retrieved, the step-by-step calculation, the comparison base used by the
  trend badge, and the settings that change the result.
  Also documented: the seven REST endpoints used and when each is called, the window
  built from the start date (including the "window entirely in the past" case), the
  reconstruction of ticket dates from the changelog, the re-anchoring of the
  configurable counting windows week by week, the "same elapsed duration" comparison
  bases, the colour thresholds, and a settings-to-indicator cross-reference table.
- `README.md`: the "Metric definitions" section now points to that reference, and the
  file tree lists it.
- `docs/INSTALLATION.md`: link to the reference from the first-time setup section.

## 1.26.1

### Fixed
- **The current-week color code was applied to the last week of the window even when
  that week was not the current week** (regression introduced with the 5-week window
  in 1.26.0). With a start date placed far enough in the past, the 5th week was
  painted yellow / amber in the charts, carried the amber card borders and the
  "current" badge, and highlighted its row in the flow signals table — while it was
  merely the reference week of a window entirely in the past.
  Every current-week marker is now conditioned on the window actually reaching today
  (`hasCurrentWeek`), in **build** and in **run**:
  - charts (throughput, story points, lead, cycle, run flow, creations per day)
    receive `currentIndex = -1` and therefore keep the completed-week colors;
  - card borders, badges, the caption highlight and the highlighted row of the flow
    signals table are neutralised through a single `body.no-current-week` switch;
  - the chart legends dedicated to the current week are hidden;
  - the remaining static labels that still said "current week" (lead / cycle notes,
    creations-per-day title and legend) now state the reference week's date.
  No calculation rule changed: only the rendering of a window with no current week.

## 1.26.0

### Changed
- **"Macrocycle start date" renamed "Start date"**, and its meaning changed. The
  analysis window is no longer "the current week plus up to 3 previous weeks bounded
  by that date": it is now the week containing the start date **plus the 4 weeks that
  follow** (5 weeks in total), **stopping at the current week** when it falls inside
  that period.
  - Window reaching today: the last week displayed is the current (incomplete) week,
    exactly as before (badges, amber highlight, "same elapsed duration" comparisons).
  - Window entirely in the past: the 5 weeks are displayed, **no week is flagged
    "current"**, and the **last week of the window** becomes the reference week for
    the key figures and the trends. Card badges, captions and the completed-tickets
    list are relabelled with that week's date, the "current week" legend entry is
    hidden, and an information banner states it explicitly.
  - Empty start date: window of 5 weeks ending on the current week (previously 4).
  - Display rules, colours and calculation rules are unchanged.
- Configuration key `macrocycleStart` renamed **`startDate`**. Existing settings and
  configuration files exported by an earlier version are **migrated automatically**
  (the legacy key is still read on load and on import), so nothing has to be re-entered.

### Added
- **Issue types counted** — new per-team setting, available in **both** Build and Run
  modes. Leave it empty to count every issue type (previous behaviour), or restrict
  the analysis to the types you care about.
  - Button **"Load types from JIRA"**: reads the real issue types of the project
    (`GET /rest/api/3/project/{key}`) and shows them as checkboxes. Picking them from
    that list removes any typo, casing or language problem.
  - The text field stays editable (comma-separated) as a fallback when JIRA is not
    reachable, and stays the single source of truth for what is saved.
  - The restriction is applied as an `issuetype IN (...)` clause on **every** query of
    both modes: delivered throughput, board snapshot (committed throughput), flow
    signals (additions / moves back to backlog) and run tickets.
  - Included in the settings export / import.

### Unchanged (verified)
- Weeks still run Monday 00:00 to Sunday 23:59, with strictly exclusive weekly
  buckets (the counting-exclusivity harness passes unchanged).
- Trends still compare the reference week to the previous one; "same elapsed
  duration" comparison bases are unchanged (a past reference week simply compares
  full week to full week).
- Story points, image export, ticket lists, colour code and thresholds untouched.

## 1.25.0

### Changed
- **The whole project is now in English.** Every user-facing string, every code
  comment and all the documentation were translated from French to English:
  - **User interface**: `dashboard.html` / `dashboard.js` (cards, charts, legends,
    table headers, ticket lists, tooltips, trend badges, status and error messages,
    exported-image header) and `options.html` / `options.js` (labels, hints,
    placeholders, weekday selects, test/save/export/import messages).
  - **Code**: comments and user-visible strings of `lib/metrics.js`, `lib/jira.js`,
    `lib/store.js`, `lib/charts.js`, `lib/export-image.js`, `background.js`, plus the
    comments of `dashboard.css` / `options.css`.
  - **Documentation and tooling**: `README.md`, `CHANGELOG.md`, `docs/INSTALLATION.md`,
    `docs/PUBLICATION.md`, `docs/updates.json`, `THIRD-PARTY.md`, `.gitignore`,
    `tools/build.sh`, `.github/workflows/release.yml`.
  - Date formatting switched from the `fr-FR` locale to `en-GB`; `<html lang>` is now
    `en` on both pages.
- **Terminology: "Scrum Master" is replaced by "Kanban facilitator"** everywhere
  (extension name and description, dashboard subtitle, documentation). This is a Kanban
  tool, so it uses Kanban vocabulary.
- **Firefox add-on id** changed from `kanban-flow@scrum-master.local` to
  `kanban-flow@kanban-flow.local` for consistency. Firefox therefore treats it as a
  distinct add-on: an existing temporary or self-hosted installation must be reinstalled
  once (settings are unaffected, and can be exported/imported anyway).

### Added
- **README and `docs/INSTALLATION.md` now state how the project is built**: Kanban Flow
  is maintained by a Kanban facilitator who is not a professional developer, with the
  help of an AI coding agent, and reviewed against real team needs. Readers know what to
  expect from the code.

### Unchanged (verified)
- **No behaviour change.** Every calculation rule, threshold, weekly window and JQL
  query is untouched. Verified by tokenising each JavaScript file before and after the
  translation: the two token streams are **identical** (same identifiers, same object
  keys, same numbers, same operators) — only string contents and comments differ.
- **No structural change** to `dashboard.html` / `options.html`: the DOM skeleton (tags,
  `id`, `class`, `data-*`, `<option value>`, `<template>` content) is byte-for-byte
  identical, so all JavaScript selectors still resolve.
- **Settings format unchanged**: config keys, storage key and export/import format are
  the same, so a settings file exported from an earlier version imports as-is.
- Configured JIRA status, priority and label values are user data and were **not**
  translated. Only the *examples* in the placeholders were adapted.

## 1.24.2

### Added
- **GitHub publication preparation.** The repository is now self-contained and
  shareable:
  - `LICENSE` (MIT) + mention of embedded html2canvas 1.4.1 (MIT).
  - `.gitignore`: excludes `dist/`, archives, and especially **settings exports**
    (`*kanban-flow-config*.json`, `config-*.json`) to prevent any API token from being
    committed by accident.
  - `tools/build.sh`: builds `dist/kanban-flow-<version>.zip` (Chrome) and `.xpi`
    (Firefox) from the version read in `manifest.json`, after a syntax check of all
    shipped JS files. Replaces the manual `jira-kanban-dashboard_vX.Y.zip` archiving.
  - `.github/workflows/release.yml`: on a `vX.Y.Z` tag, checks that the tag matches
    the manifest version, builds both packages, and creates the **GitHub release**
    with notes extracted from the matching section of this file.
  - `docs/INSTALLATION.md`: user guide (installing on Chrome and Firefox, creating the
    API token, backing up/restoring settings, updating, getting notified of new
    versions, troubleshooting).
  - `docs/PUBLICATION.md`: the maintainer's release cycle and the three real
    auto-update scenarios (GitHub only; self-hosted AMO-signed Firefox; unlisted
    Chrome Web Store).
  - `docs/updates.json`: Firefox update manifest template.
- **README**: Installation section rewritten around Releases, added package building,
  the `tools/`/`docs/`/`.github/` tree, the license, and bug-reporting guidelines.

### Unchanged
- No change in behavior, calculation rules, or extension screens: only repository and
  documentation files were added.

## 1.24.1

### Fixed
- **Exclusivity of counts around daylight-saving time changes.** Audited all metrics
  to guarantee that a ticket counted in one week (or day) cannot be counted elsewhere
  for the same metric. One defect found: splits that used a fixed 24-hour step instead
  of calendar days.
  - **"Creations per day" chart** (run mode): a daylight-saving-time week is 167 h or
    169 h. In March, the 8th boundary landed 1 hour *after* the following Monday → a
    ticket created that Monday between 00:00 and 01:00 was counted **both** in Sunday
    of week N and in Monday of week N+1. In October, conversely, the last hour of
    Sunday (23:00 → 24:00) was counted **nowhere**. Day boundaries are now computed in
    calendar days and capped at the actual end of the week.
  - **Number of elapsed days** in the current week: same fix (could show one day too
    many or too few during the daylight-saving-time week).
  - **Configurable windows** (committed throughput, additions to board / moves back to
    backlog): boundaries were fixed offsets from Monday 00:00; they drifted by 1 hour
    if the window was configured on a Sunday. Boundaries are now calendar-based.
  - **"Same elapsed duration" comparison bases** (closed, created, average resolution
    time): the window applied to the previous week is now capped at the end of that
    week, so it can never bleed into the current week.
- New internal utilities `weekInstant()` / `addDays()` in `lib/metrics.js`
  (calendar-day date arithmetic).

### Unchanged (verified, exclusivity already correct)
- Weekly bucketing via `weekIndexOf()`: `[Monday 00:00, next Monday 00:00[`
  intervals, contiguous, with no gap or overlap. A ticket completed on Monday at
  exactly 00:00 is counted in the week that starts, never the one that ends.
- Build: delivered throughput, story points, lead time, cycle time (single bucket by
  end date); additions to board / moves back to backlog (single bucket by transition
  date).
- Run: open tickets (creation date), closed tickets (closing date), list and average
  resolution time of tickets closed during the week.

### Reading note (deliberately non-exclusive counts)
Three metrics are **not** partitions by design — this is intentional and documented
in the README:
- **Committed throughput**: a snapshot of the board at the Monday window. A ticket
  that stays on the board for several weeks is counted every week (it's a stock, not
  a flow).
- **Open tickets (top card)**: current stock, compared to the stock from the end of
  the previous week.
- **Additions to board / moves back to backlog**: these count *transitions*, not
  tickets. A round trip in the same week counts on both sides (an intended churn
  signal).

## 1.24.0

### Added
- **Export the dashboard as an image**: `🖼 Export image` button + format selector
  (**PNG** or **JPG**) in the top bar, active as soon as a team is displayed.
  - The capture covers **the entire metrics page**, including the off-screen part
    (cards, charts, tables, JQL note) — not just the visible area.
  - **Collapsed ticket lists are opened** for the duration of the capture then
    collapsed again: nothing is cut off in the image.
  - A **header** specific to the image is added: team, mode (build / run), analyzed
    period, and generation date and time.
  - **×2** resolution (crisp image in a meeting or report); opaque background in JPG.
    File name: `kanban-flow_<team>_<YYYY-MM-DD>_<HHhMM>.png|jpg`.
  - Works for **both modes** (build and run); only the displayed view is captured.
- `lib/export-image.js`: export module (preparation, rasterization, download).
- `lib/html2canvas.min.js`: html2canvas 1.4.1 (MIT) **vendored**, 100% local
  rasterization — no data leaves the browser, **no additional permission** (the file
  is produced via a `Blob` and a `download` link).

### Technical details
- Our SVG charts get their colors from CSS classes; html2canvas serializes each
  `<svg>` **without** the stylesheet. Computed styles (`fill`, `stroke`, `font-*`,
  `text-anchor`, …) are therefore copied inline onto the DOM before capture, then
  removed — otherwise bars would come out black.
- The page state is restored in a `finally` block: inline styles removed, `<details>`
  collapsed again, export header hidden, button re-enabled, even on failure.

## 1.23.1

### Changed
- **Documentation brought up to date** (no behavior change): the README still
  described several rules predating 1.11.
  - **Committed throughput**: "committed" window configurable (the README still
    advertised "Ready Monday 0h–12h" hard-coded).
  - **Additions to board / moves back to backlog**: entry from *any* status, within
    the configurable "additions / removals" window (the README still described
    "Backlog → Ready, Monday 12:00 → Friday midnight").
  - **Trends**: current week vs previous week (the README still advertised "only on
    completed weeks, 2 minimum").
  - **Run mode**: closing date is read from the **changelog** (the README claimed the
    opposite); added the **run "Backlog" statuses**.
  - Added missing items: configurable windows, export/import, story points in the
    settings procedure, `/priority`, `/field`, `/comment` endpoints, `CHANGELOG.md` in
    the file tree.
- **Settings page**: the two contextual hints for board and backlog statuses no
  longer mention hard-coded windows but now point to the windows defined in section 2.

## 1.23.0

### Added
- **Build — story points tracking (per-team option)**: new checkbox *"Track story
  points for this team"* in Build mode settings. When enabled:
  - **top-of-page card** "Delivered story points" (current week, same formatting and
    trend logic as other metrics);
  - **"Delivered story points per week" chart**, placed below throughput, same
    formatting (full width, current week in yellow);
  - **"Story points" column** in the completed tickets list, inserted **before** the
    lead / cycle time columns.
- **JIRA story points field** (global, optional setting): left empty, the field is
  **auto-detected** by its name ("Story Points", "Story point estimate"…) via
  `GET /rest/api/3/field`. It can be forced (e.g. `customfield_10016`) if your site
  uses an unusual name.
- The option and the field are included in settings **export / import**.

### Notes
- Delivered story points = **sum** of the points of tickets **completed during the
  week** (same weekly bucketing as delivered throughput, no carry-over between
  weeks).
- **Unestimated** tickets are counted in the throughput but show `–` in the column
  and are not included in the sum; the card's note shows the number of estimated
  tickets.
- If the option is enabled but the field cannot be found, the card explicitly says
  so and the rest of the dashboard works normally.

## 1.22.1

### Changed
- **Run — top-of-page cards**: the 4 key figures (open, closed, created tickets,
  average resolution time) now adopt the **same style as build mode cards**: figure
  in normal text color instead of yellow. Since yellow is a warning color, it is
  reserved for alerts and the categorical coding of charts; current-week status is
  still conveyed by the "current" badge and the card's amber border (redundant
  encoding, consistent with accessibility recommendations).
- The CSS rule `#buildView .card-current .metric` becomes global
  (`.card-current .metric`): both modes now share a single treatment.
- Run view subtitle reworded (it still mentioned figures "in yellow").

## 1.22.0

### Added
- **Run mode — configurable "Backlog" statuses**: new field *Run "Backlog" statuses
  (unplanned tickets)* in Run mode project settings. Any unlisted status is
  considered **on the board** (to be worked on).
- **Run mode — new "Unplanned open tickets (backlog)" list**, placed below the
  board's open ticket list, with the same composition, the same sort order (priority
  descending then creation ascending), and the same formatting (age dots + legend).

### Changed
- The run's **"Open tickets"** list becomes **"Open tickets on the board"** and
  **excludes** tickets whose status is one of the run's backlog statuses.
- The **"Open tickets"** KPI card is unchanged: it counts **all** open run tickets
  (board + backlog).

## 1.21.0

### Build — metric presentation and cycle time
- **Top-of-page card figures** are no longer yellow: yellow is a warning color,
  unsuited to neutral data. They switch to normal text color (maximum contrast);
  current-week status is still conveyed by the "current" badge and the card border
  (redundant encoding).
- The **Throughput per week** chart now spans the **full width** of the page.
- The **Lead time** and **Cycle time** charts are placed **side by side** on the
  following row.
- In the list of tickets completed this week, the **Cycle (d)** column gets
  **colored dots + tooltips** (same colors as run mode): green ≤ 2 days, amber 2–4
  days, red > 4 days. Legend added below the list.

## 1.20.0

### Run
- **New metric (4th card): "Average resolution time"** = average
  `created → closed` for tickets **closed during the current week**.
- Same **visual encoding** as the lists' duration columns: colored dot (green ≤ 1 d,
  amber ≤ 2 d, red > 2 d) + tooltip, normal-contrast text, and a threshold legend
  below the card.
- **Trend** compared to the previous week's average over the **same elapsed
  duration** (consistent with the "closed" and "created" cards).
  Shorter = better (`higherIsBetter = false`).

## 1.19.0

### Run
- **Highest-priority tickets list**: sorted by **priority descending** then
  **creation date ascending** (previously: creation date descending only).
- The **"Created → 1st comment"** and **"Created → resolved"** columns now use the
  **colored dots + tooltips** from the age counters (green ≤ 1 d, amber ≤ 2 d, red
  > 2 d), with a legend below the list.
- **List of tickets closed this week**: new **"Created → closed"** column (total
  duration, same color code and legend).

## 1.18.1

### Fixed
- **Run — readability of age counters**: removed the colored background
  (light green/orange/red) from the "Age since created" and "Since last activity"
  columns, inherited from a light theme and out of line with the dark dashboard.
  The threshold is now indicated by a **colored dot** in front of the value, with a
  **text tooltip** ("More than 2 days"…) and a **legend** below the list. Text stays
  in the table's normal color to guarantee contrast; only the critical threshold
  gets bold emphasis. Redundant encoding (shape + color + text), consistent with
  accessibility recommendations: information is never conveyed by color alone.

## 1.18.0

### Changed (Run mode)
- **Open tickets list**: two new counters — **age since created** and **since last
  activity** (`updated` field) — colored **green** (0–1 day), **orange** (1–2 days),
  **red** (> 2 days).
- **"Creations variance / 24h" card replaced** by **"Created tickets"**: number of
  tickets created during the current week, compared to the previous week's creations
  over the **same elapsed duration** (`createdThisWeek` / `createdPrevSameElapsed`).
  The rolling 24-hour variance is removed.
- **Cards removed**: "Unassigned (open)" and "Max priority" (the information stays in
  the lists).
- **List order**: highest priority, then unassigned, then open, then closed.
- **Closed tickets list** restricted to tickets **closed during the current week**
  (previously: all closed tickets in the window).
- **Open tickets list**: all unresolved tickets regardless of creation date
  (unchanged, now guaranteed by the JQL).
- `buildRunJql` also retrieves tickets **resolved during the window**
  (`resolutiondate >= … AND < …`), to avoid missing a ticket closed this week but
  created before the window.

## 1.17.0

### Changed
- **Run — tickets created per day**: Saturday and Sunday are only shown on the chart
  if they have at least one creation (current or previous week). Monday-to-Friday
  are always shown, even at zero.
- **Run — "Closed tickets" card**: the trend no longer compares the current week to
  the **entire previous week** but to the **same elapsed duration** of the previous
  week (new `closedPrevSameElapsed` field). Example: at 14:00 on Tuesday, it compares
  to closures from Monday 00:00 to Tuesday 14:00 of the previous week. The card's
  note shows both values (same period and full week).

## 1.16.0

### Changed
- **Run**: the "Creations variance" chart is replaced by **"Tickets created per
  day"** (Monday → Sunday), current week compared to the previous week. The
  variance KPI card (and its standard deviation) is kept.
- **Run**: the **open tickets** list is sorted by **priority descending** then by
  **ascending** creation date (oldest first). The **closed tickets** list is sorted
  by priority descending then by **descending** closing date. Priority order is read
  from JIRA (`/rest/api/3/priority`), with a fallback order if the call fails.
- **Build**: the **Committed throughput** card is now shown **before** delivered
  throughput.
- **Build**: the detail list now only shows tickets **completed in the current
  week**.
- **Build + Run**: all charts are now the **same size** (no more 2-column panel).
- **Build + Run**: all ticket lists are now **collapsible** (`<details>`), collapsed
  by default.

## 1.15.0

### Changed
- **Build — top-of-page trends**: the comparison is now between the **current
  week** and the **previous week** (previously: the last two completed weeks).
  Applies to delivered throughput, committed throughput, lead time, and cycle time.
- **Run — "Open tickets" card**: the value remains the total number of currently
  open run tickets; the trend compares this stock to the number of tickets still
  open **at the end of the previous week**.
- **Run — "Closed tickets" card**: the value becomes the number of tickets
  **closed during the current week**, compared to the previous week.
- **Run — charts**: "open per week" and "closed per week" are merged into a
  **single grouped bar chart**.
- A single previous week is now enough to display a trend.

### Fixed
- **Run — creations variance**: the current week's rolling 24-hour windows are now
  capped at the present instant (unelapsed hours were counting 0 creations and
  skewing the variance). The comparison is made against the **same elapsed
  duration** of the previous week, and the metric is flagged as not meaningful until
  at least 24 hours have elapsed. The standard deviation (in tickets) is shown
  alongside the variance (in tickets²).

## 1.14.1

### Fixed
- **Run mode — "Closed on" column**: the date of entry into the closing status is
  now read from the ticket's changelog, for **all** configured closing statuses
  (Done, Cancelled, …). Previously, a ticket without a `resolutiondate` (typically
  "Cancelled") displayed its status in parentheses instead of a date, and was
  counted as closed "now".
- Consequence: the weekly "closed tickets" series now places these tickets in the
  **correct week**.
- An approximated date (a ticket closed by status with no trace in the changelog) is
  flagged with a `~` suffix.

## 1.14.0

- **Run mode — removed carry-over between weeks.** "Open tickets per week" and
  "Closed tickets per week" were **cumulative** (backlog / total closed at the end
  of each week), which re-counted tickets from previous weeks.
  - **Open tickets per week** = tickets whose **creation date** falls in the week,
    regardless of status.
  - **Closed tickets per week** = tickets whose **closing date** falls in the week.
  - Week bounds `[Monday 00:00, next Monday 00:00[`, exclusive: a ticket can only be
    counted in a single week.
- Dashboard labels adjusted ("created during the week" / "closed during the week").
- Audit of Build mode: throughput, lead time, cycle time, committed, additions to
  board, and moves back to backlog were already strictly weekly — no fix needed.

## 1.13.0

- **New** — Build mode counting windows are now **configurable** (⚙ Settings →
  "2. Metric settings" → *Counting windows*). **Global** setting, applied to all
  build teams:
  - **committed** window: day + start time + end time (default: Monday 00:00 →
    12:00);
  - **additions to board / moves back to backlog** window: day + start time and day
    + end time, end bound **excluded** (default: Monday 12:00 → Saturday 00:00,
    i.e. end of Friday).
- Dashboard labels (committed card, flow signals table headers, legend, weekly
  summary) automatically adapt to the configured windows.
- Windows are included in settings export/import; any missing or invalid value
  falls back to the historical behavior.
- No reconfiguration needed: default values exactly reproduce the previous rules.

## 1.12.1

- Relabeling: "Ready statuses" becomes **"Board statuses (work the team has
  committed to)"**, "Added to Ready" becomes **"Added to board"**. Config keys
  unchanged (`readyStatuses` / `backlogStatuses`): no reconfiguration needed.
- Contextual hints added below the two status fields, recalling the windows used.
- Calculation rules **unchanged**: committed = on the board Monday 0h→12h;
  additions to board and moves back to backlog = Monday 12:00 → end of Friday.

## 1.12.0

- **New** — Export / import of settings (⚙ Settings → "4. Settings backup"
  section): simplifies extension updates and sharing settings between colleagues.
  - Export to a `kanban-flow-config_YYYY-MM-DD.json` file (connection, settings,
    teams, statuses, labels, priorities).
  - The **API token is not exported by default** (explicit checkbox); on import, a
    file without a token never removes the one already saved.
  - File validation on import (`app`, `formatVersion`), status normalization
    (`trim`), regeneration of missing ids, confirmation before overwrite, then
    automatic save.
- **Documentation** — "Updating the extension without re-entering anything" section
  in the README (update procedure, token handling, sharing with a colleague).

## 1.11.0

- **Fix** — "Added to Ready": the rule required a `Backlog → Ready` transition,
  which always yielded 0. Now any entry into the *Ready* status from another status
  is counted, within the `[Monday 12:00, Saturday 00:00[` window.
- **Fix** — "Moved back to backlog": added the missing time filter (same
  `[Monday 12:00, Saturday 00:00[` window).
- **Robustness** — status name comparison via `trim()` + lowercase; status names
  are also *trimmed* before injection into the JQL.
- **JQL queries** — bounded on both sides (`AFTER … BEFORE …`) in `buildJql`,
  `buildChurnJql`, and `buildRunJql` via the new `windowEnd` parameter. No impact on
  the figures (the window always ends on the current week), but queries are more
  explicit and lighter.
- **Documentation** — step-by-step procedure to create a JIRA Cloud API token;
  "Flow signals" table labels aligned with the actual rules.

## 1.10.0

- Run mode: **closed tickets** statistics alongside open tickets (card, weekly
  chart, list with closing date).

## 1.9.0

- Run mode: taking configured **closing statuses** into account (tickets closed by
  status leave the open stats).

## 1.8.0

- New **Run mode** per project (run labels, max priorities, closing statuses): open
  tickets, rolling 24-hour creations variance, unassigned, highest priorities with
  delays.

## 1.7.0

- Chart pass: the current week is now systematically distinguished (cards, bars,
  lines, table) using warm tones.

## 1.6.0

- "Added to Ready" recalibrated to the `Monday 12:00 → Friday midnight` window.

## 1.5.0

- Committed throughput measured on the `Monday 0h → 12h` window; committed and
  delivered merged into a grouped bar chart.

## 1.4.0

- Committed throughput = Monday snapshot; additions/removals definitions refined.

## 1.3.0

- Committed throughput, flow signals (additions to Ready, moves back to backlog),
  current week in yellow.

## 1.2.0

- Lead time and cycle time bounded to the macrocycle start date.

## 1.1.0

- "Macrocycle start date" setting, handling of future / current-week cases, trends
  on completed weeks.

## 1.0.0

- Initial version: throughput, lead time, cycle time, and trends per team.
