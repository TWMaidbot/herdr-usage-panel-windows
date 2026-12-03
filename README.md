# Usage Panel for Herdr (Windows)

Claude, Codex and Antigravity limits in one panel of the [Herdr](https://herdr.dev) desktop
app, on **Windows**. A **Usage** button in the tab bar shows your highest limit at a glance
and opens the panel: each 5-hour and weekly limit with a colored bar and a reset countdown,
plus a toast at 80 % and 95 %.

<img src="preview.png" alt="Usage Panel" width="380">

It is Herdr's default window (`main` 0.1.18) with the Usage button and panel added. See
[RECIPE.md](RECIPE.md) for exactly what it shows and how it is built.

## What it runs

These mods are code that runs on your computer. Before you install, know that they:

| Provider | How the numbers are read | Network |
|---|---|---|
| Claude | runs [`claude-monitor`](https://github.com/Maciek-roboblog/Claude-Code-Usage-Monitor) every 15 s; it reads `~/.claude` | no |
| Antigravity | reads `~/.config/agy-usage/quota.json`, written by `scripts/agy_capture.py`, which you set as the `agy` CLI's statusLine command | no |
| Codex | runs `scripts/codex_query.py` every 5 minutes; it starts `codex app-server` and asks `account/rateLimits/read` | **yes**: Codex asks OpenAI with its own sign-in |

No script reads a credential file or sends a prompt. `agy_capture.py` writes only to
`~/.config/agy-usage/` (it drops the account email from what it saves).

## Requirements

- Windows 10/11 and the Herdr app (built and tested on 0.1.18)
- Python 3.10+ (`python` on PATH, or set `"python"` in `local.json`)
- Claude: `pip install claude-monitor` (tested 4.0.0)
- Codex: the `codex` CLI on PATH and signed in (tested 0.169.0)
- Antigravity: the `agy` CLI, signed in (tested 1.5.21)

Leave out any provider you don't use with `"providers"` in `local.json`.

## Install

1. Copy `layouts/usage-panel.json`, `layouts/usage-panel.png`, `mods/usage-panel/` and
   `mods/usage-panel-tabs/` into `%USERPROFILE%\.config\herdr-app\` (same folders). Copy whole
   folders: see *Watch out* in the recipe about a mod folder that appears without its `mod.json`.
2. Optional: copy `mods/usage-panel/local.example.json` to `local.json` next to it and edit:

   ```json
   {
     "lang": "en",
     "python": "C:/Python312/python.exe",
     "claudeMonitor": "C:/Python312/Scripts/claude-monitor.exe",
     "providers": ["claude", "codex", "antigravity"]
   }
   ```

   `lang` is `en` or `zh-TW` (Traditional Chinese). Use full paths when the programs are
   not on PATH.
3. Official Claude numbers (otherwise you get claude-monitor's local estimate): add to
   `%USERPROFILE%\.claude\settings.json`

   ```json
   "statusLine": { "type": "command", "command": "PYTHONIOENCODING=utf-8 claude-monitor --statusline" }
   ```

4. Antigravity: add to `%USERPROFILE%\.gemini\antigravity-cli\settings.json` (use your own
   python and home paths)

   ```json
   "statusLine": {
     "type": "command",
     "command": "python -I C:/Users/<you>/.config/herdr-app/mods/usage-panel/scripts/agy_capture.py",
     "stack_with_default": true
   }
   ```

   then start `agy` once. `stack_with_default` keeps agy's own status line.
5. Check and switch:

   ```sh
   herdr-app check %USERPROFILE%\.config\herdr-app\mods\usage-panel
   herdr-app check %USERPROFILE%\.config\herdr-app\mods\usage-panel-tabs
   herdr-app do layout.switch '{"name":"usage-panel"}'
   ```

   `ctrl-shift-l` switches back to your previous layout.

Or ask your agent: *"Read ~/.config/herdr-app/AGENTS.md, then add this layout:
github.com/TWMaidbot/herdr-usage-panel-windows"*.

## Notes

- Claude's official numbers and Antigravity's numbers update only while Claude Code and the
  `agy` CLI run; older numbers are marked **stale** and don't trigger toasts.
- Codex's `app-server` API and agy's statusLine payload are not documented as stable, so a
  CLI update may break a section; the panel then shows the error in red.

## Uninstall

Delete `layouts/usage-panel.json`, `layouts/usage-panel.png`, `mods/usage-panel/` and
`mods/usage-panel-tabs/`, remove the two `statusLine` entries, and delete
`~/.config/agy-usage/`.

## 繁體中文說明

在 Herdr（Windows）分頁列加一個 **Usage** 按鈕，右側面板顯示 Claude、Codex、Antigravity 的
5 小時與每週額度、重置倒數，用到 80%／95% 時跳提醒。在 `mods/usage-panel/local.json` 設
`"lang": "zh-TW"` 即顯示繁體中文。Claude 與 Antigravity 只讀本機檔案；Codex 每 5 分鐘透過
`codex` 用你的登入向 OpenAI 查詢一次。安裝步驟同上。

## License

Apache-2.0. `mods/usage-panel-tabs` is derived from the `tabs` mod shipped with the Herdr app
(© Herdr contributors, Apache-2.0); see [NOTICE](NOTICE).
