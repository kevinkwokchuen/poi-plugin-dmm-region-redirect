# Changelog

## 1.1.0 — Stable

- Promote accepted RC1 without changing runtime JavaScript or translation assets.
- Destination-aware, bounded recovery in the main game webview replaces the unconditional KanColle redirect.
- Recover configured startup destinations across validated authentication chains; preserve normal navigation safeguards.
- Windows RC1 acceptance: 4/4 passed (KanColle cold startup, DLSoft bounded fallback, New Window isolation, clean console/localization). R8 live DMM Games and KanColle startup passed; R7 live Tokyo MD and DLSoft checks passed.
- Keep New Window recovery and legacy cookie compatibility investigation outside this release; planned for v1.2.0.
- Cross-platform Node CI remains a pre-publication check; native macOS/Linux poi behavior is unverified.

## 1.1.0-rc.1 — Production release candidate

- Preserve the accepted R8 destination, navigation state, startup settings and webview service modules byte-for-byte.
- R8 live Windows acceptance confirms KanColle and DMM Games startup recovery; R7 confirmed Tokyo MD startup and bounded DLSoft fallback.
- Default to concise lifecycle/recovery logs; retain bounded startup tracing behind `POI_DMM_REGION_REDIRECT_DEBUG=1`. Reject arbitrary log values even in debug mode.
- Include an English localization resource using the existing plugin asset layout. Live loading subsequently passed RC1 acceptance.
- Document security review, known limitations and focused acceptance checks. Add read-only CI permissions and timeout.
- Preserve zero runtime dependencies and existing poi compatibility metadata; no new settings or changes to cookie handling.
- RC1 live acceptance subsequently passed; cross-platform CI pending.

## 1.1.0-r8 — Anchor matching login server redirects

- R7 live testing confirmed KanColle startup recovery, Tokyo MD startup success and a single DLSoft fallback retry with persistent denial. DMM Games failed because the matching explicit login destination arrived via `did-redirect-navigation` instead of `did-start-navigation`.
- Permit a compatible validated login destination to anchor the startup authentication bridge on either event. Continue to require a compatible public route before denial in the same redirect chain. A new navigation, conflicting destination, opaque document commit or unverified return still disarms the bridge.
- Preserve ordinary navigation behavior, strict destination validation, optional history veto, existing deadlines and retry budget. No change to webview scope, cookies or configuration.
- Retain all 181 prior tests; add 11 simulated regression tests (192 passed). R8 live Windows acceptance subsequently passed for DMM Games and KanColle.

## 1.1.0-r7 — Preserve anchored startup authentication redirect chain

- R6 live trace confirmed matching login destinations followed by an opaque accounts redirect, a validated game redirect and regional denial. R6 cancelled the startup context on the opaque redirect. The later game relationship is not known from R6 logs.
- Allow an opaque accounts.dmm.com HTTPS server redirect only after a compatible explicit login start during eligible startup; require a compatible public route to return in the same redirect chain before regional denial. No opaque URL is ever loaded by the plugin.
- Reject conflicting services, independent opaque navigation, opaque document commits and chains without verified return. Preserve optional history veto, deadlines, one retry, ordinary navigation and main webview scope.
- Add sanitized authentication bridge and direct game relationship diagnostics. Correct the same-game route classification.
- All 166 R6 tests retained and 15 targeted tests added (181 passed). Live acceptance pending.

## 1.1.0-r6 — Preserve compatible startup authentication navigation

- R5 live trace identifies a validated login-destination start immediately before startup eligibility is cancelled, despite a remembered session. Exact decoded target and subsequent events remain unconfirmed.
- Keep startup eligibility for login destinations matching the configured homepage or the identical game ID on the public and Artemis routes. Same-game route equivalence is evidence only; ordinary observed recovery retains precedence and startup fallback uses the configured homepage.
- Handle compatible login navigation with missing commit/redirect events and superseded loads; preserve optional history conflict checks, expiry, guest identity, one retry, strict URL validation and main webview scope.
- Continue sanitized event tracing after startup eligibility is cancelled, bounded to 40 trace events and the existing startup window. Add login relationship codes.
- Retain all 151 R5 tests and add 15 targeted tests (166 passed). Live startup acceptance pending.

## 1.1.0-r5 — Startup invalidation and tracing

- R4 live startup emitted `STARTUP_NAVIGATION_CHANGED` after eligibility and binding. The exact event was not identified.
- Recognize query/fragment changes on the exact configured origin and path as startup evidence only; preserve startup eligibility on matching same-document updates. Retry only the prevalidated configured URL, without copying observed parameters.
- Keep a pending startup-only retry across same-document changes on the denial page, without renewing its timer or budget. Ordinary navigation behavior is unchanged.
- Add bounded startup event/category traces with no raw URL or credentials. Retain unrelated-service invalidation, history conflict veto, webview scope, deadlines and one-retry limit.
- All 141 R4 simulated tests retained; add 10 new tests (151 passed). Live startup acceptance pending.

## 1.1.0-r4 — Simplified startup recovery

- Use poi’s existing validated homepage as the startup destination. Read the Redux setting used by the game component, with the legacy configuration getter supported. No new plugin configuration.
- Remove mandatory two-entry history and exact preceding-page matching. History is optional and only vetoes contradictory evidence; missing history no longer prevents recovery.
- Preserve the first-renderer startup window, independent live navigation tracking, delay, single retry, guest identity checks and main-webview-only scope.
- Check completed loads if document-ready is missed. Add coverage for missing history, custom homepage, and conflicting navigation. Update three old history-mandatory expectations and add 14 tests (141 total).
- Live acceptance pending; no changes to poi core or other plugins.

## 1.1.0-r3 — Remembered-session startup

- Mirror poi v12.0.1’s default homepage for absent configuration, retaining the mandatory exact two-entry history match. Never substitute the default for an invalid custom URL.
- Evaluate completed startup denial on late guest attachment or `did-stop-loading` if document readiness was missed.
- Preserve initial startup eligibility across blank bootstrap and a superseded initial homepage request; observed unrelated navigation still disarms recovery.
- Add fixed reason codes for skipped startup eligibility and disarming. No raw URLs or exceptions.
- Add 17 automated tests; 127 total passing. Live remembered-session recovery remains unverified.

## 1.1.0-r2 — Cold startup recovery

- Add bounded startup-only history recovery for the confirmed two-entry history shape. Require the previous validated entry to match the configured homepage and verify the active denial entry and guest identity. Recheck before the retry.
- Handle an already-loaded denial page without requiring another document-ready event. Retain the existing delay, retry budget and main-webview scope.
- Prevent later enable/replacement from inheriting the startup opportunity; cancel on observed unrelated navigation.
- Add sanitized startup diagnostics and 20 simulated regression tests; all 90 existing R1 tests retained. Live acceptance pending.

## 1.1.0-r1 — Development candidate

Based on the reviewed v1.0.2 repository entry point and package metadata, and the December 4 development handoff. The runtime is a modular rewrite of the navigation service; no changes to poi core or the Auto Login account manager.

- Replace hardcoded KanColle destination with validated game and conservative DMM service recovery.
- Decode the observed DMM password-login destination syntax without storing raw login URLs.
- Scope discovery to the unique main game webview; exclude New Window and other browsing contexts until v1.2.0.
- Replace cancellation of navigation with document-ready recovery, using the approved settling delays and time limits.
- Track in-memory navigation evidence and consume a single retry before loading the destination.
- Fail closed on missing identity, unsupported destination, expiry, replacement, crash, cancellation or repeated denial.
- Remove raw exception/URL logging and retain fixed diagnostic codes.
- Split into destination validation, navigation context, reusable service and standalone lifecycle modules.
- Add Node regression suite and optional cross-platform CI; npm package includes all runtime modules.
- No new UI toggle, runtime dependency, storage, cookie manipulation or authentication inspection.

Pending: live poi 12.0.1/Electron 44 acceptance, cookie timing behavior, isolated game-window mode, and final release version/compatibility metadata. Stage 3D integration remains separate; no standalone and integrated redirect handlers should run together.

## 1.0.2

Reviewed baseline: immediate region-lock recovery to a fixed KanColle URL with broad embedded-webview detection.
