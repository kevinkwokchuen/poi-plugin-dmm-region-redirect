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

### DMM Account Manager users

[DMM Account Manager](https://github.com/kevinkwokchuen/poi-plugin-dmm-account-manager) already includes this recovery functionality. If you use DMM Account Manager, you do not need to install the standalone DMM Region Redirect plugin. If you have already installed DMM Region Redirect, uninstall it and restart poi.

## How it works

The plugin observes top-level navigation in poi's main game webview. When DMM displays `https://special.dmm.com/not-available-in-your-region/`, it checks whether a valid, unexpired destination is available and whether a retry has already been attempted. Persistent denial is left untouched.

Supported destinations include:

- DMM Games (`https://games.dmm.com/`).
- Public game pages on `play.games.dmm.com` and game-frame routes on `artemis.games.dmm.com`.
- Other validated HTTPS `dmm.com` service roots and supported public routes without query parameters or fragments.

Account, transaction, opaque authentication and external URLs, as well as URLs containing query parameters or fragments, are not recovery destinations. Direct recovery for `dmm.co.jp` and FANZA is not supported. A recognized login URL may establish an intended public destination; subsequent login navigation can retain it without creating a new retry allowance.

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

## Development

Node.js 22 is recommended. From the repository directory:

```sh
npm test
npm pack --dry-run
```

On Windows PowerShell, use `npm.cmd` if script execution policy prevents `npm` from running. Automated tests cover URL validation, navigation state and simulated webview events; they are not native Electron acceptance tests.

## Changelog and license

See [CHANGELOG.md](CHANGELOG.md) for release history.

Released under the [MIT License](LICENSE).
