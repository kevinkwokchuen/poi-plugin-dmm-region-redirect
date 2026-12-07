# DMM 重定向（poi 插件）

[English](README.md) | 简体中文

一款适用于 [poi](https://github.com/poooi/poi) 的插件。当主游戏网页遇到 DMM 地区限制页面时，尝试重新访问原本要前往的页面一次。

本插件不会更改 IP 地址、地区访问权限、Cookie、登录凭据或身份验证请求。如果 DMM 仍然拒绝访问，则无法保证恢复成功。

## 功能

- 根据受支持的 DMM 游戏和服务的原定目标页面进行恢复。
- 在 poi 冷启动时，根据其已配置的主页进行恢复。
- 在 DMM 登录过程中保留已验证的目标页面。
- 每次符合条件的导航流程最多自动重试一次，防止循环重定向。

## 安装

通过 poi 的插件管理器安装或更新 `poi-plugin-dmm-region-redirect`，然后启用插件。无需单独配置主页或登录信息。

插件名称和描述支持英语、简体中文、繁体中文、日语和韩语。

### DMM 账号管理用户

[DMM 账号管理](https://github.com/kevinkwokchuen/poi-plugin-dmm-account-manager) 已内置此恢复功能。如果使用 DMM 账号管理，则无需单独安装 DMM 重定向插件。如果已安装 DMM 重定向，请卸载该插件并重新启动 poi。

## 工作原理

本插件监测 poi 主游戏网页（webview）的主框架导航。当 DMM 显示 `https://special.dmm.com/not-available-in-your-region/` 时，检查是否存在有效且未过期的目标页面，以及是否已经尝试重试。如果 DMM 持续拒绝访问，插件不会继续干预。

支持的目标页面包括：

- DMM Games（`https://games.dmm.com/`）。
- `play.games.dmm.com` 的公开游戏页面和 `artemis.games.dmm.com` 的游戏框架页面。
- 其他通过验证的 HTTPS `dmm.com` 服务首页，以及不含查询参数或片段标识符的受支持公开路径。

账号管理、交易、含不透明身份验证信息的网址及外部网址，以及含有查询参数或片段标识符的网址，均不能作为重试目标。不支持对 `dmm.co.jp` 和 FANZA 的地区限制进行自动恢复。可识别的登录网址可以提供原本要前往的公开目标页面；后续登录导航可以保留该目标，但不会增加重试次数。

### 恢复限制

| 参数 | 限制 |
| --- | --- |
| 游戏目标重试延迟 | 250 毫秒 |
| 其他服务重试延迟 | 1 秒 |
| 普通导航上下文有效期 | 60 秒 |
| 含明确目标的登录上下文有效期 | 15 分钟 |
| 初始启动恢复有效期 | 60 秒 |
| 地区限制页面初始化时间窗口 | 10 秒 |
| 自动重试次数 | 每次符合条件的流程最多一次 |

## 故障排查

常规控制台日志记录服务生命周期事件和恢复尝试。详细启动诊断默认关闭。

在 Windows 上，完全退出 poi 后，通过 PowerShell 启动（如有需要，请调整可执行文件路径）：

```powershell
$env:POI_DMM_REGION_REDIRECT_DEBUG = "1"
& "$env:LOCALAPPDATA\Programs\poi\poi.exe"
```

排查完成后，关闭 poi 并移除该环境变量，再正常启动：

```powershell
Remove-Item Env:POI_DMM_REGION_REDIRECT_DEBUG
```

常用诊断信息包括 `STARTUP_DESTINATION_RETAINED`、`GAME_RECOVERY_STARTED`、`FALLBACK_RECOVERY_STARTED` 和 `RETRY_LIMIT_REACHED`。插件仅记录预先定义的事件类别，不记录原始网址或登录凭据。

请通过 [GitHub Issues](https://github.com/kevinkwokchuen/poi-plugin-dmm-region-redirect/issues) 反馈问题，并提供 poi 与插件版本、操作系统以及相关的不含敏感信息的诊断日志。请勿分享登录凭据、Cookie 或身份验证令牌。

## 开发

建议使用 Node.js 22。在仓库目录中运行：

```sh
npm test
npm pack --dry-run
```

在 Windows PowerShell 中，如果脚本执行策略阻止 `npm` 运行，可使用 `npm.cmd`。自动测试涵盖网址验证、导航状态和模拟 webview 事件，并非 Electron 实际运行验收测试。

## 更新日志与许可证

请参阅 [CHANGELOG.md](CHANGELOG.md) 了解版本更新记录。

本插件采用 [MIT 许可证](LICENSE)。
