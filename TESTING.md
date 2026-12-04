# v1.1.0 release verification

The accepted RC1 runtime and localization asset are unchanged in stable v1.1.0. User-reported RC1 Windows acceptance: M06, M03, M04 and M07 all PASS. The following historical checklist is retained for optional targeted retesting; use the stable folder/version when testing this release. Cross-platform Node CI must be run before publication; it is not native Electron validation.

## RC1 targeted acceptance (historical)

Accepted functional baseline: R8 (KanColle and DMM Games cold startup passed in live Windows poi 12.0.1 / Electron 44); R7 (Tokyo MD startup and bounded DLSoft fallback passed); R1 (normal navigation and original DLSoft regression passed). All four navigation modules are identical to R8.

1. Fully exit poi, back up R8 outside the plugin directory, replace only its folder with RC1 and verify `1.1.0-rc.1` is loaded. Do not change the parent plugin manifest/lock or run a collection-wide npm update. Keep Remember Me, regional cookies and Let Me In settings unchanged.
2. Cold-start with the normal KanColle homepage. If denial occurs naturally, verify one recovery and correct destination; normal logging should show SERVICE_ENABLED, WEBVIEW_BOUND and GAME_RECOVERY_STARTED, without STARTUP_TRACE noise. Confirm plugin name/description remain readable and note whether the missing-translation warning appears.
3. Check ordinary DLSoft navigation (or set DLSoft as homepage for one cold start): if denial occurs, expect at most one delayed retry to DLSoft, never KanColle. Persistent denial is a correct outcome. No need to deliberately cause repeated login failures.
4. Open a DMM page in New Window and check that the standalone service does not intervene there. If no denial occurs, report recovery isolation as not observed. Restore the usual homepage.

If a test fails, enable debug logging as described in README.md and share only sanitized plugin codes. Do not share credentials, cookies, raw login URLs, tokens or vault files. Report PASS, FAIL, or NOT OBSERVED for each scenario. No need to retest every R1–R8 case manually.

`npm.cmd test` runs the automated Node test suite. The workflow tests Windows, macOS and Ubuntu on Node 22; it is not native Electron testing. Run it on a release-candidate branch before stable release. RC1 is not the public stable version; do not publish it as `latest`.
