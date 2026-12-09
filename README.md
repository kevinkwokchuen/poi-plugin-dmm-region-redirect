# DMM Region Redirect for poi

English | [简体中文](README.zh-CN.md)

A [poi](https://github.com/poooi/poi) plugin that retries the intended DMM destination once when a region-lock page interrupts navigation in the main game webview.

The plugin does not change your IP address, regional access authorization, cookies, credentials or authentication requests. Recovery is not guaranteed if DMM continues to deny access.

## Features

- Destination-aware recovery for supported DMM games and services.
- Cold startup recovery using poi's configured homepage.
- Retention of validated destinations through DMM login navigation.
- One automatic retry per eligible navigation flow, with loop protection.

## Installation

Install or update `poi-plugin-dmm-region-redirect` through poi's plugin manager, then enable it. No separate homepage or login configuration is required.

The plugin name and description are available in English, Simplified Chinese, Traditional Chinese, Japanese and Korean.

### Compatibility with DMM Account Manager

DMM Region Redirect can operate independently or coexist with a compatible [DMM Account Manager](https://github.com/kevinkwokchuen/poi-plugin-dmm-account-manager), which already includes the same recovery functionality. The supported release pair is **DMM Account Manager v1.1.0 and DMM Region Redirect v1.2.0**. Other versions are not assumed to be compatible.

| Installed configuration | Region recovery |
| --- | --- |
| Only DMM Account Manager installed and enabled | Account Manager handles recovery |
| Only DMM Region Redirect installed and enabled | Standalone Region Redirect handles recovery |
| Both compatible plugins installed and enabled | Account Manager handles recovery; standalone recovery is suppressed |
| Both installed, either or both disabled | Recovery is paused for the new plugins |
| Incompatible versions or an uncertain configuration | Recovery is paused for the new plugins |

Both plugins remain independent; neither requires the other to be installed. Account management and Autofill remain available while Account Manager is enabled, even if region recovery is paused. Older or non-cooperating plugin versions are not controlled by the new coordination mechanism and may continue their existing behavior.

### Installing, switching or troubleshooting

Fully quit and restart poi after installing, updating, uninstalling, rolling back or changing which plugin should provide recovery. Closing a plugin tab or reloading a window is not a full restart.

- To use both plugins, install the compatible pair, enable both and fully restart poi.
- To use either plugin on its own, uninstall the other plugin and fully restart poi. Disabling the other plugin while leaving it installed is not sufficient.
- If recovery pauses following a plugin or lifecycle change, check the installed versions and enabled states, then fully restart poi. Recovery does not automatically transfer to the other plugin. A normal disable/re-enable of a standalone plugin can resume recovery if cleanup completed and the installation configuration is unchanged; if uncertain, fully restart poi.

Do not modify installed plugin files while poi is running. Unannounced on-disk changes may not be detected during the session.

## How it works

The plugin observes top-level navigation in poi's main game webview. When DMM displays `https://special.dmm.com/not-available-in-your-region/`, it checks whether a valid, unexpired destination is available and whether a retry has already been attempted. Persistent denial is left untouched.

Supported destinations include:

- DMM Games (`https://games.dmm.com/`).
- Public game pages on `play.games.dmm.com` and game-frame routes on `artemis.games.dmm.com`.
- Other validated HTTPS `dmm.com` service roots and supported public routes without query parameters or fragments.

Account, transaction, opaque authentication and external URLs, as well as URLs containing query parameters or fragments, are not recovery destinations. Direct recovery for `dmm.co.jp` and FANZA is not supported. A recognized login URL may establish an intended public destination; subsequent login navigation can retain it without creating a new retry allowance.

The recovery engine also preserves the validated destination when an abort can be attributed to a superseded login document in a recognized navigation sequence. This does not extend the recovery deadlines or retry allowance.

### Recovery limits

| Parameter | Limit |
| --- | --- |
| Game destination retry delay | 250 ms |
| Other service retry delay | 1 second |
| Ordinary navigation context | 60 seconds |
| Explicit login context | 15 minutes |
| Initial startup eligibility | 60 seconds |
| Denial initialization window | 10 seconds |
| Automatic retries | One per eligible flow |

## Troubleshooting

Standard console output reports service lifecycle events and recovery attempts. Detailed startup tracing is disabled by default.

On Windows, fully exit poi and launch it from PowerShell (adjust the executable path if necessary):

```powershell
$env:POI_DMM_REGION_REDIRECT_DEBUG = "1"
& "$env:LOCALAPPDATA\Programs\poi\poi.exe"
```

After troubleshooting, close poi and remove the environment variable before starting normally:

```powershell
Remove-Item Env:POI_DMM_REGION_REDIRECT_DEBUG
```

Useful diagnostic messages include `STARTUP_DESTINATION_RETAINED`, `GAME_RECOVERY_STARTED`, `FALLBACK_RECOVERY_STARTED` and `RETRY_LIMIT_REACHED`. The plugin logs predefined event categories rather than raw URLs or credentials.

Report issues through [GitHub Issues](https://github.com/kevinkwokchuen/poi-plugin-dmm-region-redirect/issues). Include your poi and plugin versions, operating system and relevant sanitized diagnostic messages. Do not share credentials, cookies or authentication tokens.

## Platform compatibility

Developed and tested with poi 12.0.1 and Electron 44. The table describes verification of the new coexistence functionality.

| Platform | Coexistence verification |
| --- | --- |
| Windows | Controlled native Electron tests passed before the recovery correction; targeted live poi coexistence checks passed with the corrected development versions |
| macOS | Controlled native Electron tests passed on Apple Silicon; Intel macOS and live poi coexistence unverified |
| Linux | Automated source tests passed; native and live poi coexistence unverified |

The controlled native coexistence tests used development versions before the recovery correction. The targeted Windows live checks used the corrected development versions and did not separately verify region recovery.

## Development

Node.js 22 is recommended. From the repository directory:

```sh
npm test
npm pack --dry-run
```

On Windows PowerShell, use `npm.cmd` if script execution policy prevents `npm` from running. Automated tests cover URL validation, navigation state, simulated webview events and plugin coexistence; they are not native Electron acceptance tests.

## Changelog and license

See [CHANGELOG.md](CHANGELOG.md) for release history.

Released under the [MIT License](LICENSE).
