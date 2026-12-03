// Usage Panel: Claude, Codex and Antigravity limits for the Herdr app on Windows.
//
// Shared by mods/usage-panel and mods/usage-panel-tabs. Herdr loads modules only
// from a mod's own folder, so mods/usage-panel-tabs/usage.js is a copy of this
// file: keep the two the same.
//
// The tab bar (always shown) polls and publishes the snapshots with setShared();
// the panel draws them and can refresh them.
//
//   Claude       claude-monitor --once --output json (local files; official
//                numbers come from its Claude Code statusLine hook)
//   Codex        scripts/codex_query.py -> `codex app-server`
//                account/rateLimits/read (Codex asks OpenAI with its own login)
//   Antigravity  ~/.config/agy-usage/quota.json, written by
//                scripts/agy_capture.py as agy's statusLine hook
//
// Optional settings: mods/usage-panel/local.json (see DEFAULTS).

export const MOD = "usage-panel";
export const KEYS = { claude: "usage-panel.claude", codex: "usage-panel.codex", agy: "usage-panel.agy" };
export const EVERY_MS = 15000;               // Claude and Antigravity (local files)
export const CODEX_EVERY_MS = 5 * 60 * 1000; // Codex (network)
const AGY_STALE_MS = 10 * 60 * 1000;         // agy writes only while it runs
const CODEX_STALE_MS = 15 * 60 * 1000;       // failed Codex refreshes keep the last numbers this long

// Percent used at which a toast appears, most urgent last.
export const ALERTS = [
  { at: 80, level: "warning" },
  { at: 95, level: "error" },
];

export const DEFAULTS = {
  lang: "en",                     // "en" or "zh-TW"
  python: "python",               // runs scripts/codex_query.py
  claudeMonitor: "claude-monitor",
  providers: ["claude", "codex", "antigravity"], // shown, in this order
};

export async function loadConfig(readTextFile, appHome) {
  try {
    const text = await readTextFile(`${appHome}/mods/${MOD}/local.json`);
    const cfg = { ...DEFAULTS, ...(text ? JSON.parse(text) : {}) };
    if (!Array.isArray(cfg.providers)) cfg.providers = DEFAULTS.providers;
    return cfg;
  } catch {
    return { ...DEFAULTS };
  }
}

export const agyFile = (home) => `${home}/.config/agy-usage/quota.json`;
export const codexScript = (appHome) => `${appHome}/mods/${MOD}/scripts/codex_query.py`;

const STR = {
  en: {
    title: "Usage",
    official: "official", estimate: "estimate", stale: "stale",
    loading: "Loading…", refresh: "Refresh", refreshing: "Refreshing…",
    updated: (time, secs) => `Updated ${time} · every ${secs}s`,
    win: {
      five_hour: "5-hour limit", seven_day: "Weekly limit",
      w300: "5-hour limit", w10080: "Weekly limit",
      "gemini-5h": "Gemini 5-hour", "gemini-weekly": "Gemini weekly",
      "3p-5h": "Other models 5-hour", "3p-weekly": "Other models weekly",
    },
    span: (d, h, m) => (d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`),
    resets: (span, at) => `resets in ${span} (${at})`,
    ago: (n, unit) => (unit === "now" ? "just now" : `${n}${{ m: " min", h: " h", d: " d" }[unit]} ago`),
    pace: (elapsed, used) => `5-hour window: ${elapsed}% of the time gone, ${used}% used`,
    estimateNote: "Local estimate. Official numbers appear while Claude Code runs with the statusLine hook.",
    idle: "Not used yet", rolled: "Reset; waiting for agy to report", noData: "No data",
    agyEmpty: "No data yet: start agy once (with the statusLine hook set up).",
    agyReported: (ago, stale) => `agy reported ${ago}${stale ? "; start agy to update" : ""}`,
    codexQueried: (ago, min) => `Checked ${ago} · every ${min} min`,
    credits: (n, date) => `Free resets: ${n} left${date ? ` (first expires ${date})` : ""}`,
    monitorMissing: (p) => `claude-monitor not found (${p}). Install it: pip install claude-monitor`,
    exitCode: (c) => `exited with code ${c}`,
    agyReadFail: (m) => `Can't read the Antigravity quota file: ${m}`,
    codexFail: (m) => `Codex check failed: ${m}`,
    alertTitle: (src, name, pct) => `${src} ${name}: ${pct} used`,
    alertBody: (span) => `resets in ${span}`,
  },
  "zh-TW": {
    title: "用量",
    official: "官方", estimate: "估算", stale: "過期",
    loading: "讀取中…", refresh: "重新整理", refreshing: "更新中…",
    updated: (time, secs) => `更新於 ${time} · 每 ${secs} 秒`,
    win: {
      five_hour: "5 小時額度", seven_day: "7 天額度",
      w300: "5 小時額度", w10080: "每週額度",
      "gemini-5h": "Gemini 5 小時額度", "gemini-weekly": "Gemini 每週額度",
      "3p-5h": "第三方模型 5 小時額度", "3p-weekly": "第三方模型每週額度",
    },
    span: (d, h, m) => (d ? `${d}天 ${h}時` : h ? `${h}時 ${m}分` : `${m}分`),
    resets: (span, at) => `${span}後重置（${at}）`,
    ago: (n, unit) => (unit === "now" ? "剛剛" : `${n} ${{ m: "分鐘", h: "小時", d: "天" }[unit]}前`),
    pace: (elapsed, used) => `5 小時區段已過 ${elapsed}% 時間，用了 ${used}%`,
    estimateNote: "目前是依本機紀錄的估算值；Claude Code 執行中時會換成官方數字。",
    idle: "尚未使用", rolled: "已重置，等 agy 回報新數字", noData: "沒有資料",
    agyEmpty: "還沒有資料：開一次 agy 就會記錄額度。",
    agyReported: (ago, stale) => `agy ${ago}回報${stale ? "，開 agy 可更新" : ""}`,
    codexQueried: (ago, min) => `${ago}查詢 · 每 ${min} 分鐘`,
    credits: (n, date) => `免費重置：剩 ${n} 次${date ? `（最早 ${date} 到期）` : ""}`,
    monitorMissing: (p) => `找不到 claude-monitor（${p}），請先安裝：pip install claude-monitor`,
    exitCode: (c) => `結束碼 ${c}`,
    agyReadFail: (m) => `讀不到 Antigravity 額度檔：${m}`,
    codexFail: (m) => `Codex 查詢失敗：${m}`,
    alertTitle: (src, name, pct) => `${src} ${name}已用 ${pct}`,
    alertBody: (span) => `${span}後重置`,
  },
};

export function strings(lang) {
  return STR[lang] ?? STR.en;
}

const lastLine = (text) => (text ?? "").trim().split("\n").pop();
const notFound = (msg) => /not found|cannot find|No such file|os error 2/i.test(msg);

// Claude: runs claude-monitor once. Exit codes 10 (near limit) and 11 (at
// limit) still print a full report.
export async function collectClaude(exec, cfg, s) {
  const at = Date.now();
  try {
    const r = await exec(cfg.claudeMonitor, ["--once", "--output", "json"], { timeout: 60000 });
    let d;
    try { d = JSON.parse(r.stdout); } catch { throw new Error(lastLine(r.stderr || r.stdout) || s.exitCode(r.code)); }
    const windows = ["five_hour", "seven_day"].map((key) => {
      const w = d?.limits?.[key] ?? {};
      return {
        key, tag: key === "five_hour" ? "5h" : "7d",
        pct: typeof w.used_percentage === "number" ? w.used_percentage : null,
        resetsAt: typeof w.resets_at_epoch === "number" ? w.resets_at_epoch * 1000 : null,
        state: "ok",
      };
    });
    const pace = d?.pace && typeof d.pace.elapsed_percentage === "number"
      ? { used: d.pace.used_percentage, elapsed: d.pace.elapsed_percentage } : null;
    return { at, error: null, report: { official: d?.confidence === "official", stale: Boolean(d?.stale), windows, pace } };
  } catch (e) {
    const msg = String(e?.message ?? e);
    return { at, error: notFound(msg) ? s.monitorMissing(cfg.claudeMonitor) : msg, report: null };
  }
}

// Codex: asks once through scripts/codex_query.py. On failure the previous
// report is kept, marked stale once it is old, with the error.
export async function collectCodex(exec, cfg, prev, s, appHome) {
  const at = Date.now();
  let error;
  try {
    const r = await exec(cfg.python, ["-I", codexScript(appHome)], { timeout: 60000 });
    let d;
    try { d = JSON.parse(r.stdout); } catch { d = { error: lastLine(r.stderr || r.stdout) || s.exitCode(r.code) }; }
    if (!d.error) {
      const windows = (d.windows ?? []).map((w) => {
        const mins = w.windowDurationMins;
        const tag = mins === 300 ? "5h" : mins === 10080 ? "7d" : mins >= 1440 ? `${Math.round(mins / 1440)}d` : `${Math.round(mins / 60)}h`;
        return {
          key: `w${mins}`, tag,
          pct: typeof w.usedPercent === "number" ? w.usedPercent : null,
          resetsAt: typeof w.resetsAt === "number" ? w.resetsAt * 1000 : null,
          state: "ok",
        };
      });
      return { at, error: null, report: { fetchedAt: at, stale: false, plan: d.plan ?? null, windows, resetCredits: d.resetCredits ?? null } };
    }
    error = d.error;
  } catch (e) {
    error = String(e?.message ?? e);
  }
  const old = prev?.report ?? null;
  return { at, error: s.codexFail(error), report: old ? { ...old, stale: at - old.fetchedAt > CODEX_STALE_MS } : null };
}

// Antigravity: reads the quota agy last reported. No file yet: report null, no error.
export async function collectAgy(readTextFile, home, s) {
  const at = Date.now();
  try {
    const text = await readTextFile(agyFile(home));
    if (text == null) return { at, error: null, report: null };
    const d = JSON.parse(text);
    const capturedAt = typeof d.captured_at === "number" ? d.captured_at * 1000 : null;
    const windows = ["gemini-5h", "gemini-weekly", "3p-5h", "3p-weekly"].map((key) => {
      const tag = key.endsWith("5h") ? "5h" : "7d";
      const q = d?.quota?.[key];
      if (!q || typeof q.remaining_fraction !== "number") return { key, tag, pct: null, resetsAt: null, state: "missing" };
      const reset = Date.parse(q.reset_time ?? "");
      // Nothing used, or a 1970 reset time: the window has not started.
      if (q.remaining_fraction >= 1 || !reset || reset <= 0) return { key, tag, pct: 0, resetsAt: null, state: "idle" };
      // Past its reset since agy last reported: the window has rolled over.
      if (reset <= at) return { key, tag, pct: null, resetsAt: null, state: "rolled" };
      return { key, tag, pct: Math.max(0, Math.min(100, (1 - q.remaining_fraction) * 100)), resetsAt: reset, state: "ok" };
    });
    return { at, error: null, report: { capturedAt, plan: d.plan_tier ?? null, stale: !capturedAt || at - capturedAt > AGY_STALE_MS, windows } };
  } catch (e) {
    return { at, error: s.agyReadFail(String(e?.message ?? e)), report: null };
  }
}

// Green below 50 %, yellow below 80 %, red from 80 %.
export function bandColor(pct, t) {
  if (pct == null) return t.muted;
  return pct >= 80 ? t.ansi1 : pct >= 50 ? t.ansi3 : t.ansi2;
}

export const pctText = (pct) => (pct == null ? "—" : `${Math.round(pct)}%`);

export function span(resetsAt, now, s) {
  const mins = Math.max(0, Math.round((resetsAt - now) / 60000));
  return s.span(Math.floor(mins / 1440), Math.floor((mins % 1440) / 60), mins % 60);
}

export function clock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function day(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function ago(ms, now, s) {
  const mins = Math.floor((now - ms) / 60000);
  if (mins < 1) return s.ago(0, "now");
  if (mins < 60) return s.ago(mins, "m");
  if (mins < 1440) return s.ago(Math.floor(mins / 60), "h");
  return s.ago(Math.floor(mins / 1440), "d");
}

// The highest percent among the fresh reports, for the Usage button.
export function topPct(...reports) {
  const all = reports.flatMap((r) => (r && !r.stale ? r.windows : [])).map((w) => w.pct).filter((p) => p != null);
  return all.length ? Math.max(...all) : null;
}

// Toasts due for this report. `seen` maps "<source>:<window>@<reset>" to the
// highest threshold already shown, and is updated in place.
export function dueAlerts(report, seen, now, source, s) {
  const out = [];
  if (!report || report.stale) return out;
  for (const w of report.windows) {
    if (w.pct == null) continue;
    const id = `${source}:${w.key}@${w.resetsAt ?? 0}`;
    const hit = ALERTS.filter((a) => w.pct >= a.at).pop();
    if (!hit || (seen[id] ?? 0) >= hit.at) continue;
    seen[id] = hit.at;
    out.push({
      title: s.alertTitle(source, s.win[w.key] ?? w.key, pctText(w.pct)),
      body: w.resetsAt ? s.alertBody(span(w.resetsAt, now, s)) : "",
      level: hit.level,
    });
  }
  for (const id of Object.keys(seen)) {
    const reset = Number(id.split("@")[1]);
    if (reset && reset < now) delete seen[id];
  }
  return out;
}
