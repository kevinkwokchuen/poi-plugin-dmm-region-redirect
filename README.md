# poi-plugin-dmm-region-redirect

An [poi](https://github.com/poooi/poi) plugin that automatically redirects DMM region-lock page to KanColle game page when using DMM overseas.

## Features

- Automatically detects DMM region-lock page and redirects to KanColle game page.
- Compatable with `poi-plugin-new-window` plugin (Only acts on main poi browser window.)

## Installation

### Manual installation

Download the latest release from the GitHub Releases page.

Install the package into Poi's plugin directory and register it as a local npm dependency.

Restart Poi and enable the plugin if necessary.

### npm installation

Paste `poi-plugin-dmm-region-redirect` in the plugins tab and click the install button.

## Note

The plugin only redirects URL. It does not bypass region blocks due to IP Address (Need [`poi-plugin-let-me-in`](https://github.com/kcwiki/poi-plugin-let-me-in#readme) and enable ""DMM cookie" option in common setting instead).

## License

MIT
