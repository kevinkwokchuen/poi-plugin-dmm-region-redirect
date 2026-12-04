# DMM Region Redirect for poi — v1.1.0

This standalone plugin observes DMM navigation in poi's **main game webview** and retries a validated destination once when DMM shows `https://special.dmm.com/not-available-in-your-region/`. It does not change IP addresses, credentials, cookies or regional access authorization. Recovery may fail if DMM continues to deny access.

## Behavior

- Known games: `games.dmm.com/`, `play.games.dmm.com/game/<id>`, `artemis.games.dmm.com/member/pc/init-game-frame/<id>` (optional trailing slash for game routes).
- Other DMM services: validated HTTPS `dmm.com` or its subdomains, with parameter-free roots or conservative public route families. For example, `https://dlsoft.dmm.com/` is eligible for one fallback retry.
- The observed `accounts.dmm.com/service/login/password/=/path=<encoded URL>/channel=games` format can establish a validated intended destination. The plugin does not inspect the login form or authentication requests. Opaque or unsupported login destinations cannot establish a recovery target. The startup-only transit exception is described below.
- Recovery waits for the region-lock document's `dom-ready`, then 250 ms for recognized gaming destinations or 1,000 ms for fallback services. The initialization window is at most 10 seconds from observed denial. Navigation context expires after 60 seconds (15 minutes for a recognized login flow).
- There is no hardcoded KanColle fallback. A validated, observed server redirect may update the destination; a validated explicit login path takes precedence. Unknown, unsafe or ambiguous destinations are left alone. Query strings, fragments, encoded generic paths, account/transaction endpoints and unrecognized generic path families are excluded.
- One retry is consumed before `loadURL`. If denial persists, no automatic retry is re-armed until a validated non-denial page has committed and reached `dom-ready` (or the service/webview is reset). Electron's navigation events do not reliably distinguish an explicit user click from scripted navigation, so v1.1.0 deliberately errs on the side of not retrying from a repeatedly denied page.
- Only the unique `webview.kancolle-webview` in the plugin's host document is eligible. Other webviews, subframes and New Window are unaffected. Expansion to other browser contexts is deferred to v1.2.0.

## Cold startup recovery (v1.1.0)

On first activation in a host renderer, within its first 60 seconds, v1.1.0 reads poi's existing `config.poi.misc.homepage` through the renderer's Redux getter (or the legacy `config.get`). There is no new plugin setting. For an absent setting only, it uses the same default as poi v12.0.1. A custom unsupported homepage or unavailable configuration API fails closed.

If the initial main webview reaches regional denial without a normal observed recovery plan, v1.1.0 uses that validated configured homepage as the intended destination. No login page, authentication check, exact history length or matching previous history entry is required. A finished denial document can be checked immediately; otherwise v1.1.0 waits for `dom-ready` or completed `did-stop-loading`. A late attachment can also trigger this check. The normal 250/1,000 ms delay and single retry budget still apply.

Normal observed navigation always takes precedence. Observed unrelated navigation disarms startup eligibility, and optional history may veto the fallback if it shows a conflicting previous destination or forward entries. Missing/unavailable history is not a veto. Query/fragment variants of the configured homepage in live startup events and history do not become retry targets. v1.1.0 treats the same validated origin/path as the configured homepage for startup evidence only, including same-document events. Same-document changes on the denial page do not cancel an already scheduled startup-only retry or reset its deadline. Ordinary navigation validation is unchanged. A validated login destination that matches the configured homepage, or the same case-sensitive game ID on the public game page and Artemis frame, can preserve startup eligibility. This is evidence only: the fallback retries the configured homepage, not a synthesized URL. A fully observed ordinary recovery plan still takes precedence. A different game, unrelated service, or independently opened opaque login disarms the homepage fallback. v1.1.0 can retain startup evidence across an opaque HTTPS accounts.dmm.com server redirect after a matching explicit login destination observed at navigation start or during a server redirect, but requires a compatible public route to appear in the same server-redirect chain before denial. An opaque URL is never a retry target; no token is decoded or logged. A new navigation or committed opaque page before a compatible return disarms this bridge. Ordinary navigation logic is unchanged. A missed login commit or redirect can be recovered only when the actual guest reaches the denial document and the startup evidence remains compatible. Unrelated paths still disarm startup. Before recovery the service revalidates the guest identity, denial URL, context and deadline. A renderer-local marker prevents a later re-enable or replacement from renewing startup eligibility. No persistent state or config writes are introduced.

The initial homepage can itself commit before denial (including a client-side redirect), so the guarded startup opportunity can remain eligible during the initial 60-second window until used, invalidated, or expired. This is a heuristic: the renderer cannot always distinguish cold startup from a first plugin enable or other navigation within that window. Optional history checks reduce the risk of using a stale homepage; they can also conservatively veto ambiguous cases. R7 live acceptance confirmed KanColle startup recovery, successful Tokyo MD startup and bounded DLSoft fallback. R8 live acceptance also confirmed DMM Games and KanColle recovery. The stable release retains the accepted RC1 runtime byte-for-byte. RC1 passed all four targeted Windows checks: KanColle cold startup, DLSoft bounded fallback, New Window isolation, and clean console/localization.

## Installation

After publication, install or update `poi-plugin-dmm-region-redirect` through poi’s plugin manager. For a controlled manual installation from the source ZIP:

1. Exit poi fully. Back up the installed `%APPDATA%\poi\plugins\node_modules\poi-plugin-dmm-region-redirect` folder outside the plugins directory. Keep the existing parent `package.json` and lockfile unchanged; back them up as well.
2. Extract the v1.1.0 ZIP. Replace only the existing plugin folder with the included `poi-plugin-dmm-region-redirect` folder (the folder containing `package.json`, `index.js` and `lib`). Do not nest it inside the existing plugin folder or install a second copy.
3. Start poi, enable the plugin, and check the installed version is `1.1.0` if displayed. The startup console should show `[DMM Region Redirect] WEBVIEW_BOUND` when the main view is present and `SERVICE_ENABLED`. If poi's package manager restores an earlier published version, stop testing; do not run a broad npm update/install/ci against the entire plugin collection. Verify the installed files first.
4. Keep your usual regional cookie option and Let Me In settings. Disable any other copy of this redirect service. Test normal navigation; only report recovery if a region-lock page naturally occurs.

Rollback: exit poi, replace the v1.1.0 folder with the backed-up RC1 (or previous stable) folder and restart. v1.1.0 introduces no persistent state or config migration. The separately supplied release `.tgz` is the npm publication artifact.

## Development

Node.js 22 recommended; zero runtime dependencies. From the extracted source directory:

```powershell
npm.cmd test
npm.cmd pack --dry-run
```

The source ZIP includes pure URL/state tests, simulated webview event/lifecycle tests and an optional Windows/macOS/Linux Node CI workflow. These are not live Electron/poi tests. The runtime uses the main webview's DOM event API directly instead of scanning Electron WebContents through remote. It verifies unique DOM membership and `getWebContentsId()` before recovery. This also avoids introducing another remote dependency. The legacy `poiPlugin.apiVer` mapping is preserved from v1.0.2; R8 passed targeted live startup checks in poi 12.0.1/Electron 44 on Windows; RC1 subsequently passed all four targeted Windows acceptance checks. Cross-platform Node CI and native macOS/Linux poi operation are not yet verified.

## Diagnostics

Only allowlisted event codes are emitted. Normal operation logs service lifecycle, webview binding, retry attempts and important failures. Detailed startup diagnostics are disabled by default. To enable them for one troubleshooting session, fully exit poi and launch it from PowerShell with the environment variable set (adjust the executable path if needed):

```powershell
$env:POI_DMM_REGION_REDIRECT_DEBUG = "1"
& "$env:LOCALAPPDATA\Programs\poi\poi.exe"
```

Close poi and remove the variable with `Remove-Item Env:POI_DMM_REGION_REDIRECT_DEBUG` before starting normally again. The flag is read at plugin activation and is not stored in poi settings.

In debug mode v1.1.0 retains `STARTUP_TRACE_<EVENT>_<CATEGORY>` for at most 40 events in the original 60-second startup window, even after eligibility is cancelled (e.g. `STARTUP_TRACE_IN_PAGE_HOMEPAGE_VARIANT`, `STARTUP_TRACE_START_OTHER_SERVICE`). These report event and route classification, never the raw URL, query, fragment, game ID, or login token. `STARTUP_LOGIN_MATCH`, `STARTUP_LOGIN_SAME_GAME` and `STARTUP_LOGIN_CONFLICT` describe the relationship of a validated login destination to the configured homepage. `STARTUP_AUTH_BRIDGE`, `STARTUP_AUTH_RETURN_MATCH` and `STARTUP_AUTH_RETURN_UNVERIFIED` describe the startup-only opaque authentication transit; `STARTUP_GAME_MATCH`, `STARTUP_GAME_SAME_GAME` and `STARTUP_GAME_CONFLICT` distinguish direct game redirects. `SAME_GAME_ROUTE` distinguishes an alternate compatible route from `OTHER_GAME`. Other codes include `STARTUP_ELIGIBLE`, `STARTUP_ALREADY_CHECKED`, `STARTUP_WINDOW_EXPIRED`, `STARTUP_CONFIG_UNAVAILABLE`, `STARTUP_HOMEPAGE_INVALID`, `STARTUP_NAVIGATION_CHANGED`, `STARTUP_LOAD_FAILED`, and `STARTUP_DESTINATION_RECOVERED`, `STARTUP_CONTEXT_UNVERIFIED` (startup context expired, blocked, or contradicted by optional history), `SERVICE_ENABLED`, `WEBVIEW_BOUND`, `WEBVIEW_ATTACHED`, `GAME_RECOVERY_STARTED`, `FALLBACK_RECOVERY_STARTED`, `RETRY_LIMIT_REACHED`, `RECOVERY_LOAD_FAILED`, `WEBVIEW_GONE`, `SERVICE_DISABLED`, and sanitized initialization/discovery failure codes. Do not share credentials, raw login URLs, cookies or vault files.

## Limitations

Navigation before attachment outside the guarded v1.1.0 startup case, missing events, unknown login flow variants and unsupported service paths fail closed. The 250/1,000 ms delays allow document initialization but are not guarantees that poi's cookie handler has finished or that DMM will allow access. Native Electron tests were not run in this build environment. New Window isolation passed live RC1 acceptance; recovery inside New Window is deliberately excluded until v1.2.0. The isolated game-window layout and native macOS/Linux compatibility remain unverified. Generic fallback URL validation cannot prove that every public-looking route is read-only; recovery is bounded and excludes account/transaction routes, queries and fragments. v1.1.0 includes an English metadata resource following the existing Leveling plugin’s assets/i18n layout; the RC1 live localization check passed.

### New Window scope

New Window v5.0.2 is intentionally unaffected. It can still encounter regional denial. Source review found a legacy cookie-setting key (`poi.enableDMMcookie`) and expired fixed cookie dates; the Windows tester confirmed that this legacy key is false while the current poi setting (`poi.misc.dmmcookie`) is true. This establishes a configuration mismatch, not the cause of every denial. Investigate the cookie compatibility and expanded browsing scope separately in v1.2.0.
