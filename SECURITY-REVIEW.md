# RC1 production and security review

Scope: static review of accepted R8 source and Node regression tests, plus the RC1 logging/packaging delta. Not a penetration test or a live Electron security audit.

## Review findings

| Area | Finding |
|---|---|
| URL trust boundary | HTTPS only, exact DMM domain boundary, strict game paths, no embedded userinfo or nonstandard ports, no query/fragment retry targets; generic service paths are restricted to public-looking routes. |
| Authentication | Only explicit validated login destinations become targets. Opaque account redirects can preserve startup evidence after a matching anchor and require a compatible return. No opaque target is loaded. No credentials, cookie changes, guest script injection or request inspection. |
| Startup | One renderer-local startup opportunity, 60-second deadline, reads existing poi homepage, optional history conflict veto. This is a heuristic, not proof of genuine startup. First activation within the window can look like startup. |
| Scope | Unique connected main webview and guest identity checked before retry; no global enumeration. Other webviews are excluded by design; live New Window isolation passed RC1 acceptance. |
| Timing/lifecycle | One timer, cancellation and state reset on navigation, disable or replacement; generation and identity checked again at retry. Document-ready plus 250/1000 ms settling delays; no guarantee of cookie completion. |
| Retry | Budget consumed before loadURL; repeated denial does not renew budget until validated normal completion or service/webview reset. Some aborted-load event sequences may stop without RETRY_LIMIT_REACHED; that code is not a required proof of stopping. |
| Diagnostics | RC1 allowlists fixed codes at output boundary. Startup trace categories are bounded and opt-in; no raw exception objects or URLs. |
| Dependencies | No runtime npm dependencies; retains host Electron/poi trust assumptions. |

## Decision

Preserve `lib/destination.js`, `lib/navigation-context.js`, `lib/redirect-service.js`, and `lib/startup-options.js` byte-for-byte from R8. No new behavior change is required on the available evidence. RC1 only changes logging, adds English metadata resources, tests and release documentation. Existing license text and compatibility mapping are retained.

## Residual risks and release gates

- Generic public-looking URLs may still have server-side effects; URL validation is not proof of read-only behavior. The fallback is conservative but not a full DMM route allowlist.
- An eligible first enable shortly after renderer creation cannot always be distinguished from actual startup. History conflict checks may miss unknown transitions or veto valid recovery.
- DMM may change its login/redirect formats; missing or ambiguous evidence can prevent recovery.
- The translation asset layout follows the existing Leveling plugin archive. The offered Let Me In translation file was not available to inspect; loader behavior and warning removal subsequently passed RC1 live acceptance.
- R8 live acceptance covers KanColle and DMM Games, R7 covers Tokyo MD and DLSoft. RC1 live checks (including New Window isolation) passed 4/4. Cross-platform Node CI is pending. No isolated game-window or native macOS/Linux poi claim.
- The historical MIT license lacks a named copyright holder. Retained as previously agreed; owner may update in a future release.

Do not run standalone and integrated Stage 3D services together. v1.2.0 expansion and Stage 3D remain separate work.
