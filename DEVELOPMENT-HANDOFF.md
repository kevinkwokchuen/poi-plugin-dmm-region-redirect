# Region Redirect — accepted v1.1.0 baseline and next development stages

Date: 2026-12-04. Stable package prepared from accepted RC1; publication and cross-platform CI remain pending.

## Acceptance record

- Environment: Windows x64, poi 12.0.1, Electron 44.0.0, New Window 5.0.2, Let Me In 1.0.1 (compatibility-patched baseline).
- R1: normal KanColle, Tokyo MD / DMM Games, DLSoft and existing regional cookie / Let Me In compatibility passed; cold startup failed.
- R7: KanColle cold startup recovered, Tokyo MD startup worked, DLSoft cold startup retried once and remained denied. DMM Games failed because a matching login URL arrived as a server redirect rather than navigation start.
- R8: DMM Games and KanColle cold startup both passed, with one recovery attempt recorded in each trace. 192 simulated tests passed.
- RC1: M06 KanColle cold startup, M03 DLSoft bounded fallback, M04 New Window isolation and M07 clean console/localization all passed (user-reported). 200 automated tests passed. Stable runtime and localization are unchanged from RC1. Final local Node 22.16.0 regression run: 200 passed, 0 failed, 0 skipped. This is not native Electron CI.

## Preserve in later changes

Only the unique main game webview is eligible in v1.1.0. Preserve validated destinations, no universal KanColle fallback, one retry per navigation flow, 250 ms game / 1,000 ms other-service settling delays after document initialization, 10-second denial initialization window, 60-second normal context / 15-minute login context. Keep recovery state in memory, cancel on conflicting navigation or lifecycle changes, and reject unverified targets. Startup uses poi's configured homepage within the guarded renderer-local 60-second startup opportunity; history is optional conflicting evidence, not a required match. A compatible explicit login destination at start or server redirect may anchor opaque authentication transit, requiring compatible return in the same chain. No authentication data, cookies, arbitrary URL logging or persistent state. Retain all automated tests and prefer a few targeted manual scenarios.

## v1.2.0 — New Window and expanded browsing scope (not implemented)

The user confirmed that opening games.dmm.com inside New Window v5.0.2 now leads to the modern region-lock page; it previously sometimes worked. They also confirmed `window.config.get('poi.misc.dmmcookie', false)` is true and `window.config.get('poi.enableDMMcookie', false)` is false. Prior upstream source review identified the old key in New Window, fixed February 2019 cookie expiration dates and an embedded webview inside its BrowserWindow. The main and secondary webviews appear to share the default session, but the installed source and runtime session identity have not been independently verified. Old Region Redirect's broader webview enumeration may also have affected the secondary webview. None of these observations alone proves the cause of the current regional denial.

References for the next review: https://github.com/poooi/plugin-new-window/blob/master/new-window.ts ; https://github.com/poooi/plugin-new-window/blob/master/views/index.tsx ; https://github.com/poooi/plugin-new-window/blob/master/webview-preload.js ; https://github.com/poooi/poi/blob/v12.0.1/assets/js/cookie-hack.js . Verify the installed v5.0.2 files before editing. Review actual guest/session lifecycle, current vs legacy cookie option, expiration handling, and web security separately. Avoid duplicating cookie handling or changing poi core; do not introduce a second redirect service. Keep independent per-WebContents navigation context, lifecycle and retry budgets, exclude developer tools, subframes and external browsers, preserve main-view behavior. Test multi-window isolation and closure. Scope expansion is intentionally deferred from v1.1.0.

## Auto Login Stage 3D

Integrate only into the accepted Stage 3B R3.1 baseline, not deferred Stage 3C experiments. No separate Region Redirect toggle: the merged plugin's enable state controls service lifetime; Autofill controls automatic credential filling only. Avoid simultaneous standalone and integrated redirect services. Preserve credential storage/UI/autofill; no cookie changes or Let Me In downloader integration. Decide whether to integrate v1.1.0 or v1.2.0 after standalone work is accepted.

## Publication gates

Run the existing Windows/macOS/Ubuntu Node 22 workflow on the exact final source before npm publication. Native macOS/Linux poi and isolated game-window layout remain unverified. The legacy compatibility mapping and MIT license are preserved (historical copyright holder omission remains deferred). No GitHub or npm write was performed in preparing this archive.
