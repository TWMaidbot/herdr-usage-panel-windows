# Usage Panel (Windows)

Herdr's default window with one addition, built for Windows: a **Usage** button in the
tab bar that opens a panel with your Claude, Codex and Antigravity limits. Each 5-hour and
weekly limit has a bar in green, yellow or red, a reset countdown, and a toast when it
passes 80 % and 95 %. Claude and Antigravity are read from files on this computer; Codex
is checked every 5 minutes through the `codex` CLI.

![Usage Panel](preview.png)

## What you see

- **Tab bar** (42px, Herdr's `tabs` bar): after Files and Changes (when enabled) and
  before the window buttons, a **Usage** button shaped like its neighbours: h26, px8,
  gap 5, radius 6, text 12, a 14px bar-chart icon (`mods/usage-panel/usage.svg`),
  `selected` background while the panel shows. After the label, the highest percent of
  all fresh limits (text 11.5, in that limit's band color), e.g. `Usage 35%`.
- **Panel** (the right column `panel` of the main layout, 368px, min 280, max 900): a
  card, radius 10, 1px `border`, `background` fill, text 13.
  - Header, h42: **Usage** (semibold), bottom border.
  - One section per provider, in this order: **Claude**, **Codex**, **Antigravity**,
    separated by a 1px top border, padding 14 horizontal, 8 top, 10 bottom.
    - Heading row, h30: the name (semibold) and a chip (px5 py1, radius 4, 1px border,
      text 10.5): Claude `official` / `estimate`, Codex the plan (`Plus`), Antigravity the
      plan (`Google AI Pro`). `stale` replaces the chip when the numbers are old. The chip
      text is `muted`, or `ansi3` (yellow) for `estimate` and `stale`.
    - Per limit, three lines: tag (`5h` / `7d`, the terminal font, 11.5, `muted`, 24px
      column), the name (12.5) and the percent (13, semibold, band color); a 6px bar,
      radius 3, fill in the band color over a track of the same color at 15 % (`…26`
      alpha); then `resets in 2h 15m (13:10)` (11.5, `dim`).
    - Bands: below 50 % `ansi2` (green), below 80 % `ansi3` (yellow), from 80 % `ansi1`
      (red).
    - Claude: `5-hour limit`, `Weekly limit`, then `5-hour window: 55% of the time gone,
      35% used` (12, `muted`). With only a local estimate, a yellow note says official
      numbers appear while Claude Code runs with the statusLine hook.
    - Codex: `5-hour limit`, `Weekly limit`, `Free resets: 2 left (first expires 12/13)`
      when the account has reset credits, and `Checked 1 min ago · every 5 min` (11.5,
      `dim`, yellow when stale).
    - Antigravity: `Gemini 5-hour`, `Gemini weekly`, `Other models 5-hour`,
      `Other models weekly` (third-party models in Antigravity), then
      `agy reported just now`. A limit with nothing used shows 0 % and `Not used yet`; one
      whose reset passed since agy last reported shows `—` and `Reset; waiting for agy to
      report`. Before agy has ever reported: `No data yet: start agy once …`.
    - A stale section's rows dim to 50 %. An error shows as a red line (12) under the
      heading.
  - Footer, h40, top border: `Updated 10:54 · every 15s` (11.5, `dim`) and a **Refresh**
    button (h26, px10, radius 7, `raised`, text 12; `Refreshing…` while busy).
- Text is English by default; `"lang": "zh-TW"` in `mods/usage-panel/local.json` switches
  every label, countdown and toast to Traditional Chinese.

## How it behaves

- Usage toggles the panel like Files and Changes: the first click selects `usage` in the
  `panel-body` stack and shows `panel`; the second hides it. The panel choice is
  remembered per space, as the shipped tab bar does for Files and Changes.
- The tab bar is always shown, so it does the polling and the toasts, even if the panel
  was never opened:
  - Claude and Antigravity every 15 s while the window is visible, every 60 s otherwise.
  - Codex every 5 minutes (it goes over the network).
  - Refresh in the panel checks all three at once.
- Toasts: when a fresh limit reaches 80 % (`warning`) or 95 % (`error`), once per
  threshold per limit per reset period. Title `Claude 5-hour limit: 85% used`, body
  `resets in 1h 12m`. Clicking one runs `usage-panel-tabs.open-usage`, which opens the
  panel. Stale numbers never toast.
- Staleness: Claude follows claude-monitor's own `stale` flag; Antigravity is stale after
  10 minutes without an agy report; Codex keeps its last numbers when a check fails, shows
  the error, and turns stale after 15 minutes.
- Agent statuses (working, blocked, done, idle), tabs, spaces and panes look and behave
  exactly as in Herdr's default window; this layout does not change them.

## Built from

- `layouts/usage-panel.json`: a clone of Herdr's `main` layout 0.1.18 (`cloned_from`), with
  `"preview": "layouts/usage-panel.png"` and two changes: the `tabs` block uses the
  `usage-panel-tabs` mod, and the `panel-body` stack gets a third child
  `{ "id": "usage", "type": "block", "content": { "mod": "usage-panel" } }`.
- `mods/usage-panel-tabs`: a clone of Herdr's `tabs` mod 0.1.18. Added: `initUsage`
  (loads the settings, starts two `cx.timer.every` timers, listens to `nextCommand()` for
  `open-usage`), `pollLocal`, `pollCodex`, `alert` (`notify()` with
  `action: { name: "usage-panel-tabs.open-usage" }`), `usageButton`, and `"usage"` appended
  to the panels it restores per space. It publishes `setShared("usage-panel.claude" |
  "usage-panel.codex" | "usage-panel.agy", { at, error, report })`. Toast state is in its
  `localStorage` key `alerts`.
- `mods/usage-panel` (`place: none`): the panel view (`main.js`) and `usage.js`, the shared
  logic: settings, strings (en, zh-TW), the three collectors, bands, countdowns and toast
  thresholds. `usage.js` is copied byte for byte into `mods/usage-panel-tabs`.
- Settings: optional `mods/usage-panel/local.json` over these defaults:
  `{ "lang": "en", "python": "python", "claudeMonitor": "claude-monitor",
  "providers": ["claude", "codex", "antigravity"] }` (`providers` also sets the order).
- Programs it runs, all through `exec`:
  - **Claude**: `claude-monitor --once --output json` from
    [Claude-Code-Usage-Monitor](https://github.com/Maciek-roboblog/Claude-Code-Usage-Monitor)
    (`pip install claude-monitor`). It reads `~/.claude`. Its `limits.five_hour` /
    `seven_day` give `used_percentage` and `resets_at_epoch`; `confidence: "official"`
    when its Claude Code statusLine hook (`claude-monitor --statusline`) has captured
    Claude's own `rate_limits`, else a local estimate.
  - **Codex**: `python -I mods/usage-panel/scripts/codex_query.py`. The script starts
    `codex app-server`, sends JSON-RPC `initialize`, `initialized` and
    `account/rateLimits/read`, prints `{plan, windows: [{usedPercent,
    windowDurationMins, resetsAt}], resetCredits: {available, nextExpiresAt}}` and ends
    the `codex` process tree. Codex contacts OpenAI with its own sign-in.
  - **Antigravity**: no program at poll time. `scripts/agy_capture.py` is agy's
    statusLine command; agy pipes it a JSON session description on every status update,
    and it writes `~/.config/agy-usage/quota.json` (`captured_at`, `plan_tier`, `quota`)
    plus `latest.json`, then prints one ASCII line. The panel reads `quota.json` with
    `readTextFile`. `quota` has `gemini-5h`, `gemini-weekly`, `3p-5h`, `3p-weekly`, each
    `{remaining_fraction, reset_time, reset_in_seconds}`.
- `herdr` functions: `exec`, `readTextFile`, `home`, `appHome`, `shared`, `setShared`,
  `notify`, `nextCommand`, `checking`, `theme`, `settings`, `window`, `run`
  (`layout.select`, `layout.show`, `layout.hide`).
- Art: `mods/usage-panel/usage.svg` (a 24×24 stroke bar chart, tinted), and the tab
  bar's Windows window-button icons from the shipped `tabs` mod.

## Watch out

- **It runs programs and one of them reaches the network.** `claude-monitor` and
  `agy_capture.py` only read and write local files; `codex_query.py` makes `codex` ask
  OpenAI for this account's limits every 5 minutes. No script reads a credential file,
  and none sends a prompt.
- **Windows only.** Paths, `taskkill /T` and `CREATE_NO_WINDOW` in `codex_query.py`, and the
  tested setup are Windows 11. `codex` from npm is `codex.cmd → node → codex.exe`: killing
  only the first process leaves `codex app-server` running, so the script closes stdin and
  falls back to `taskkill /T /F`.
- **Write `mod.json` before Herdr sees a new mod folder.** The first time Herdr finds a
  folder it docks a copy into the shown layout using `mod.json`'s `place`; a folder that
  appears without `mod.json` gets docked on the right as an extra panel. Copy whole
  folders, or remove the stray block from the layout.
- **Official Claude numbers need the statusLine hook**:
  `"statusLine": { "type": "command", "command": "PYTHONIOENCODING=utf-8 claude-monitor --statusline" }`
  in `~/.claude/settings.json`. Without `PYTHONIOENCODING=utf-8` the `·` in Claude Code's
  status line prints as mojibake on non-UTF-8 Windows code pages. Official numbers stay
  fresh only while Claude Code runs (claude-monitor treats a capture older than 10 minutes
  as stale).
- **Antigravity numbers need agy's statusLine hook** (agy 1.5 or newer):
  `"statusLine": { "type": "command", "command": "python -I <home>/.config/herdr-app/mods/usage-panel/scripts/agy_capture.py", "stack_with_default": true }`
  in `~/.gemini/antigravity-cli/settings.json`. They update only while the `agy` CLI
  runs (not the Antigravity desktop app); starting agy is enough, no prompt needed. The
  first payloads carry the quota before `plan_tier`, so the script keeps the last plan.
  A `1970-01-01` reset time means the window has not started.
- `codex app-server` and `account/rateLimits/read` are marked experimental in the Codex
  CLI (tested on 0.169.0); agy's statusLine payload is undocumented (tested on 1.5.21);
  claude-monitor's JSON is its own (tested on 4.0.0). Any of them may change.
- Herdr loads modules only from a mod's own folder: edit `usage.js` in one mod and copy it
  to the other.
- **The layout is a clone of `main` 0.1.18.** After a Herdr update, compare
  `layouts/usage-panel.json` and `mods/usage-panel-tabs/main.js` with the shipped
  `layouts/main.json` and `mods/tabs/main.js`, and re-apply only the additions listed in
  Built from.

## Done when

- `herdr-app check` passes for `mods/usage-panel` and `mods/usage-panel-tabs`.
- `herdr-app do layout.switch '{"name":"usage-panel"}'` shows Herdr's default window with
  a Usage button and a percent in the tab bar.
- Clicking Usage opens the panel on the right with Claude, Codex and Antigravity sections;
  clicking it again hides it.
- `claude-monitor --once --output json` prints JSON with `limits.five_hour`;
  `python -I mods/usage-panel/scripts/codex_query.py` prints JSON with two `windows` and
  leaves no `codex app-server` process behind.
- After starting `agy` once, `~/.config/agy-usage/quota.json` exists and the Antigravity
  section shows `agy reported just now`.
- Clicking Refresh changes the footer's `Updated` time.
- With `"lang": "zh-TW"` in `mods/usage-panel/local.json`, the panel reads `用量`.
