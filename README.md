# DMM Region Redirect for poi — v1.1.1

Maintenance release. Observes DMM navigation in poi's unique main game webview and retries a validated destination once when DMM displays the exact `special.dmm.com/not-available-in-your-region/` denial route. It does not alter access authorization, IP addresses, credentials, cookies, or authentication requests. A retry can still be denied.

## Behavior

- The v1.1.0 target validator and denial detector are unchanged: recognized DMM game routes and conservative parameter-free HTTPS `dmm.com` service destinations only. No account, transaction, arbitrary external, query-bearing or opaque URL is a retry target.
- The original explicit DMM login destination format can establish a validated public destination. Any path in the exact HTTPS `accounts.dmm.com/service/login` route family can preserve already eligible navigation context; individual endpoint names, authentication return sequences and opaque token syntax are not prerequisites. A recognizable conflicting or invalid explicit destination cancels old evidence. An opaque page alone cannot create a destination or renew a deadline.
- The original one-time configured homepage fallback remains bounded by the renderer's first 60 seconds. It requires compatible observed evidence, and optional conflicting history can veto it. History cannot create a new target. A completed public destination ends an explicitly anchored pending flow. The original initial-homepage client-redirect heuristic is retained for cold startup.
- Recovery waits for the denial document to be ready, then 250 ms for games or 1,000 ms for other services. Existing limits: 60-second ordinary context, 15-minute explicit-login context, 10-second denial initialization window. Startup-only evidence cannot extend its 60-second window. An independently observed explicit login retains only its original login budget.
- The retry is consumed before `loadURL`. Persistent denial is left alone. Repeated events, login transit and same-document updates do not renew a spent retry. A committed, ready, validated public page can release the block for a genuinely independent flow.
- Only `webview.kancolle-webview` is monitored. New Window, popups, subframes and other webviews are unaffected. Direct `dmm.co.jp` startup, FANZA endpoints and multi-window expansion remain deferred. No additional runtime dependencies, guest scripts, polling, network interception, cookie writes, credential access or poi core changes.

## Installation

1. Fully exit poi. Back up the installed `%APPDATA%\poi\plugins\node_modules\poi-plugin-dmm-region-redirect` folder outside the plugin directory. Preserve the parent manifest and lockfile.
2. Extract the v1.1.1 source ZIP and replace only the existing plugin folder with the contained `poi-plugin-dmm-region-redirect` folder (not a nested copy).
3. Disable any integrated Auto Login redirect or other duplicate redirect service. Confirm poi reports version `1.1.1` on startup. Keep normal poi cookie and Let Me In settings unchanged.
4. With `https://games.dmm.com/` configured as the homepage, start normally with a session requiring authentication and log in manually. If denial occurs naturally, check for one recovery attempt and the result. Leave persistent denial untouched. Do not force repeated denial or modify cookies for testing.

Rollback: close poi and restore the backed-up plugin folder. There is no config or persistent-state migration. The tarball contains the standalone release.

## Development and diagnostics

Node.js 22, no runtime dependencies. Run `npm.cmd test` and `npm.cmd pack --dry-run` on Windows. Source ZIP includes simulated webview tests and the existing Windows/macOS/Linux CI workflow. The outstanding unauthenticated cold-start recovery test passed in poi 12.0.1 / Electron 44 on Windows using RC4; v1.1.1 has identical runtime files. Hosted CI remains pending.

For one troubleshooting session, close poi and launch from PowerShell (adjust path if necessary):

```powershell
$env:POI_DMM_REGION_REDIRECT_DEBUG = "1"
& "$env:LOCALAPPDATA\Programs\poi\poi.exe"
```

Look for `STARTUP_DESTINATION_RETAINED`, followed by `GAME_RECOVERY_STARTED` or `FALLBACK_RECOVERY_STARTED` if an eligible denial occurs. `RETRY_LIMIT_REACHED` indicates a second denial after the single retry. Debug output contains only predefined event categories. The earlier RC2/RC3 endpoint diagnostics and auth-bridge/return diagnostics have been removed. The environment flag is not persisted. Close poi and use `Remove-Item Env:POI_DMM_REGION_REDIRECT_DEBUG` to remove it before a normal launch. Do not share credentials, raw login URLs, cookies or authentication tokens.

## Limitations

A simulated event sequence does not prove live regional recovery. The plugin can only retry an eligible public destination; it cannot guarantee access. Unrecognized or unrelated navigation, expired context, ambiguous guest identity, genuine load failures and conflicting history may prevent recovery. The original initial-homepage heuristic is not proof of the user's intent in every case. Generic public-looking service paths cannot be guaranteed read-only; the original conservative validation remains. Native macOS/Linux acceptance testing has not been performed for this maintenance release.
