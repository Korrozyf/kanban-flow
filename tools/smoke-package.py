#!/usr/bin/env python3
"""Smoke-test the built Chrome ZIP or unsigned Firefox XPI in an isolated browser."""

import argparse
import base64
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from zipfile import ZipFile


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def wait_for(probe, message):
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        if result := probe():
            return result
        time.sleep(0.1)
    raise AssertionError(message)


class Driver:
    def __init__(self, port):
        self.url = f"http://127.0.0.1:{port}"
        self.session = ""

    def request(self, route, data=None, method=None):
        body = json.dumps(data).encode() if data is not None else None
        req = Request(self.url + route, body, {"Content-Type": "application/json"}, method=method)
        try:
            with urlopen(req, timeout=45) as reply:
                return json.load(reply)["value"]
        except HTTPError as err:
            raise AssertionError(f"WebDriver {route}: {err.read().decode()}") from err

    def command(self, route, data=None, method=None):
        return self.request(self.session + route, data, method)

    def evaluate(self, script, *args):
        return self.command("/execute/sync", {"script": script, "args": args})

    def await_js(self, script, *args):
        result = self.command("/execute/async", {
            "script": "const callback = arguments[arguments.length - 1]; "
                      "const args = Array.from(arguments).slice(0, -1); "
                      "(async (...args) => {" + script + "})(...args)"
                      ".then(value => callback({value}), error => callback({error: String(error)}));",
            "args": args,
        })
        check("error" not in result, result.get("error"))
        return result.get("value")

    def goto(self, url):
        self.command("/url", {"url": url})

    def new_tab(self, url):
        old_handles = set(self.command("/window/handles"))
        self.await_js(f"await {API}.tabs.create({{url: args[0]}});", url)
        handle = wait_for(lambda: next((item for item in self.command("/window/handles")
                                        if item not in old_handles), None), "Settings tab did not open")
        self.switch(handle)
        return handle

    def switch(self, handle):
        self.command("/window", {"handle": handle})


API = '(typeof browser === "undefined" ? chrome : browser)'
JIRA_MOCK = r"""
window.jiraCalls = [];
window.fetch = async (url, options) => {
  const target = new URL(url);
  const jql = options?.body ? JSON.parse(options.body).jql : '';
  jiraCalls.push({host: target.hostname, auth: options?.headers?.Authorization, path: target.pathname, jql});
  let fixture = {};
  if (target.pathname.endsWith('/myself')) fixture = {displayName: 'Fixture'};
  if (target.pathname.endsWith('/statuses') || target.pathname.endsWith('/priority')) fixture = [];
  if (target.pathname.endsWith('/search/jql')) {
    if (window.holdQueries) await window.holdQueries;
    fixture = {issues: target.hostname === 'imported-fixture.atlassian.net' ? [{
      key: 'NEW-1', fields: {created: new Date(Date.now() - 3600000).toISOString(),
        resolution: null, status: {name: 'Closed'}, summary: 'Undated closure'},
      changelog: {total: 0, histories: []}
    }] : []};
  }
  return new Response(JSON.stringify(fixture));
};
"""


def browser_session(driver, browser, binary, archive, work, manifest):
    if browser == "chrome":
        unpacked = work / "extension"
        with ZipFile(archive) as package:
            package.extractall(unpacked)
        caps = {"browserName": "chrome", "goog:chromeOptions": {
            "binary": binary, "enableExtensionTargets": True,
            "args": ["--headless=new", "--disable-dev-shm-usage", "--no-sandbox",
                     "--no-first-run", "--disable-background-networking", "--proxy-server=http://127.0.0.1:9",
                     "--host-resolver-rules=MAP * ~NOTFOUND", f"--load-extension={unpacked}"],
        }}
    else:
        caps = {"browserName": "firefox", "moz:firefoxOptions": {
            "binary": binary, "args": ["-headless"],
            "prefs": {"network.proxy.type": 1, "network.proxy.http": "127.0.0.1", "network.proxy.http_port": 9,
                      "network.proxy.ssl": "127.0.0.1", "network.proxy.ssl_port": 9, "network.dns.disablePrefetch": True},
        }}
    session = driver.request("/session", {"capabilities": {"alwaysMatch": caps}})
    driver.session = "/session/" + session["sessionId"]
    driver.command("/timeouts", {"script": 15000, "pageLoad": 20000})
    browser_version = session["capabilities"]["browserVersion"]
    if browser == "chrome":
        def worker():
            targets = driver.command("/goog/cdp/execute", {"cmd": "Target.getTargets", "params": {}})["targetInfos"]
            return next((target["url"] for target in targets if target["type"] == "service_worker"
                         and target["url"].startswith("chrome-extension://") and target["url"].endswith("/background.js")), None)
        origin = wait_for(worker, "Packaged Chrome service worker did not start").rsplit("/", 1)[0]
    else:
        install = driver.command("/moz/addon/install", {"path": str(archive), "temporary": True})
        expected = manifest["browser_specific_settings"]["gecko"]["id"]
        check(install == expected, f"Firefox installed unexpected add-on: {install}")
        driver.command("/moz/context", {"context": "chrome"})
        origin = driver.evaluate("return WebExtensionPolicy.getByID(arguments[0]).getURL('');", expected).rstrip("/")
        driver.command("/moz/context", {"context": "content"})
    return origin, browser_version


def exercise(driver, origin, version, manifest):
    driver.goto(origin + "/dashboard.html")
    dashboard = driver.command("/window")
    wait_for(lambda: driver.evaluate("return document.querySelector('#statusMessage').textContent.includes('Welcome');"),
             "Dashboard did not initialize in the clean profile")
    background = driver.await_js(f"return {API}.runtime.sendMessage({{type: 'jkd-update-check'}});")
    check(background["ok"] and background["state"]["current"] == manifest["version"], "Packaged background/update listener did not respond correctly")
    driver.evaluate(JIRA_MOCK)
    old = {"baseUrl": "https://old-fixture.atlassian.net", "email": "old@example.invalid", "token": "old-fake-token",
           "startDate": "2024-01-08", "buildPeriodMode": "recent", "runPeriodMode": "recent",
           "projects": [{"id": "team", "name": "Old team", "key": "OLD", "mode": "run", "doneStatuses": ["Closed"]}]}
    driver.await_js(f"await {API}.storage.local.set({{jkd_config: args[0]}});", old)
    driver.evaluate("document.querySelector('#refreshBtn').click();")
    wait_for(lambda: driver.evaluate("return document.querySelector('#projectSelect').options.length === 2;"), "Legacy team did not load")
    driver.evaluate("const select = document.querySelector('#projectSelect'); select.value = 'team'; select.dispatchEvent(new Event('change')); ")
    ready = "return !document.querySelector('#markdownDownloadBtn').disabled;"
    wait_for(lambda: driver.evaluate(ready), "Legacy team did not render")
    check(driver.evaluate("return document.querySelector('#runStartDate').value;") == old["startDate"], "Legacy period did not load")

    options_page = origin + "/" + manifest["options_ui"]["page"]
    old_team_loaded = "return document.querySelector('#exportProjectList')?.textContent.includes('Old team');"
    stale_options = driver.new_tab(options_page)
    wait_for(lambda: driver.evaluate(old_team_loaded), "Settings did not initialize")
    driver.new_tab(options_page)
    wait_for(lambda: driver.evaluate(old_team_loaded), "Second Settings tab did not initialize")
    driver.evaluate(JIRA_MOCK)
    imported = {**old, "baseUrl": "https://imported-fixture.atlassian.net", "email": "new@example.invalid", "token": "new-fake-token",
                "startDate": "2025-06-02", "buildPeriodMode": "complete",
                "projects": [{**old["projects"][0], "name": "Imported team", "key": "NEW"},
                             {"id": "another", "name": "Another team", "key": "ALT", "mode": "run"}]}
    driver.evaluate("""
      window.confirm = () => true;
      const transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(arguments[0])], 'fixture.json', {type: 'application/json'}));
      const input = document.querySelector('#importFile');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    """, {"app": "kanban-flow", "formatVersion": 5, "jiraConnectionIncluded": True, "config": imported})
    wait_for(lambda: driver.evaluate("return document.querySelector('#backupResult').textContent.includes('imported and saved');"),
             "Verified Settings import did not complete offline")
    driver.switch(stale_options)
    driver.evaluate("document.querySelector('#exportBtn').click();")
    wait_for(lambda: driver.evaluate("return document.querySelector('#backupResult').textContent.includes('before exporting projects');"),
             "A stale Settings tab could export the replaced project list")

    driver.switch(dashboard)
    driver.evaluate("""
      jiraCalls.length = 0;
      window.holdQueries = new Promise(resolve => { window.releaseQueries = resolve; });
      document.querySelector('input[name="runPeriod"][value="complete"]').checked = true;
      document.querySelector('#runPeriodApply').click();
    """)
    wait_for(lambda: driver.evaluate("return jiraCalls.some(call => call.path.endsWith('/search/jql'));"),
             "Apply did not request a JIRA analysis")
    check(not driver.evaluate(ready), "Apply left stale exports enabled during analysis")
    driver.evaluate("window.releaseQueries(); window.holdQueries = null;")
    wait_for(lambda: driver.evaluate(ready), "Applying a period after import did not render the imported team")
    data = driver.await_js(f"return {API}.storage.local.get(['jkd_config', 'jkd_period_preferences']);")
    check(data["jkd_config"]["token"] == imported["token"] and data["jkd_config"]["projects"][0]["key"] == "NEW",
          "Apply restored old teams or credentials")
    check(data["jkd_period_preferences"] == {"startDate": imported["startDate"], "buildPeriodMode": "complete", "runPeriodMode": "complete"},
          "Apply overwrote an untouched imported period value")
    check(driver.evaluate("return [...document.querySelector('#projectSelect').options].slice(1).map(option => option.textContent);") ==
          ["Imported team (NEW)", "Another team (ALT)"], "Dashboard kept a stale team list")
    calls = driver.evaluate("return jiraCalls.filter(call => call.path.endsWith('/search/jql'));")
    expected_auth = "Basic " + base64.b64encode(f"{imported['email']}:{imported['token']}".encode()).decode()
    check(calls and all(call["host"] == "imported-fixture.atlassian.net" and call["auth"] == expected_auth
                        and 'project = "NEW"' in call["jql"] for call in calls), "Analysis did not use the imported project and credentials")
    check(driver.evaluate("return document.querySelector('#runPeriodWarning').textContent.includes('no reliable closing date') && "
                          "document.querySelector('#runMonthlyNote').textContent.includes('no reliable closing date');"), "Undated closures are not visible in weekly and monthly coverage")
    text = driver.evaluate("JKDMarkdown.download = text => window.exported = text; document.querySelector('#markdownDownloadBtn').click(); return window.exported;")
    check(text and "Imported team" in text and "Old team" not in text and "Monthly closures without a reliable date" in text,
          "Markdown export did not use the renewed results and coverage")

    driver.await_js("await JKDStore.saveImportedConfig({...await JKDStore.loadConfig(), token: ''});")
    driver.evaluate("document.querySelector('#refreshBtn').click();")
    wait_for(lambda: driver.evaluate("return document.querySelector('#statusMessage').textContent.includes('Incomplete settings');"),
             "Refresh did not report incomplete settings")
    check(not driver.evaluate(ready), "Exports remain enabled for an incomplete connection")
    driver.await_js("await JKDStore.saveImportedConfig({...await JKDStore.loadConfig(), token: args[0]});", imported["token"])
    driver.evaluate("document.querySelector('#refreshBtn').click();")
    wait_for(lambda: driver.evaluate(ready), "Dashboard did not recover after settings were restored")

    driver.await_js("await JKDStore.saveImportedConfig({...await JKDStore.loadConfig(), projects: args[0]});", imported["projects"][1:])
    driver.evaluate("document.querySelector('#runPeriodApply').click();")
    wait_for(lambda: driver.evaluate("return document.querySelector('#statusMessage').textContent.includes('no longer configured');"),
             "Apply did not report that the selected team was removed")
    check(not driver.evaluate(ready), "Exports remain enabled for removed team")
    print(f"PASS {manifest['version']} in browser {version}: startup, legacy storage, import → Apply → Markdown, and stale/undated coverage")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("browser", choices=["chrome", "firefox"])
    parser.add_argument("archive", type=Path)
    parser.add_argument("--binary", required=True)
    parser.add_argument("--driver", required=True)
    args = parser.parse_args()
    archive = args.archive.resolve()
    with ZipFile(archive) as package:
        check(package.testzip() is None, "Archive integrity check failed")
        manifest = json.loads(package.read("manifest.json"))
        source = json.loads((Path(__file__).resolve().parent.parent / "manifest.json").read_text())
        check(manifest["manifest_version"] == 3 and manifest["version"] == source["version"], "Manifest version mismatch")
        check(manifest["options_ui"]["page"] in package.namelist(), "Missing Settings page")
        if args.browser == "chrome":
            check(manifest["background"] == {"service_worker": "background.js"} and "browser_specific_settings" not in manifest,
                  "Bad Chrome background or browser settings")
        else:
            check(manifest["background"] == {"scripts": ["lib/update.js", "background.js"]} and
                  manifest["browser_specific_settings"]["gecko"]["id"] == source["browser_specific_settings"]["gecko"]["id"],
                  "Bad Firefox background order or changed extension ID")
    with tempfile.TemporaryDirectory(prefix="kanban-flow-smoke-") as temp, socket.socket() as sock:
        work = Path(temp)
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        sock.close()
        driver = Driver(port)
        with (work / "webdriver.log").open("w+") as log:
            env = {**os.environ, "NO_PROXY": "localhost,127.0.0.1", "no_proxy": "localhost,127.0.0.1"}
            if args.browser == "firefox":
                # Only the isolated test browser uses privileged WebDriver for
                # looking up the randomly assigned extension origin.
                env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
            # GeckoDriver must grant system access; Firefox rejects it in session arguments.
            extra = (["--host", "127.0.0.1", "--allow-system-access"]
                     if args.browser == "firefox" else ["--allowed-ips=127.0.0.1"])
            proc = subprocess.Popen([args.driver, f"--port={port}", *extra], stdout=log, stderr=log, env=env)
            try:
                def started():
                    check(proc.poll() is None, "WebDriver exited at startup")
                    try:
                        return driver.request("/status")["ready"]
                    except URLError:
                        return False
                wait_for(started, "WebDriver did not start")
                origin, version = browser_session(driver, args.browser, args.binary, archive, work, manifest)
                exercise(driver, origin, version, manifest)
            except Exception:
                log.seek(0)
                print(log.read()[-8000:], flush=True)
                raise
            finally:
                try:
                    if driver.session:
                        driver.command("", method="DELETE")
                finally:
                    proc.terminate()
                    try:
                        proc.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                        proc.wait()


if __name__ == "__main__":
    main()
