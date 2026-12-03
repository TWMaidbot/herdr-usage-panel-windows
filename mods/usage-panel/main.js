// Usage Panel: the right-hand panel of the usage-panel layout.
// Draws the snapshots mods/usage-panel-tabs publishes (shared "usage-panel.*");
// Refresh checks every enabled provider at once from here.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, readTextFile, shared, setShared, theme, settings, checking, home, appHome } from "herdr";
import {
  KEYS, DEFAULTS, EVERY_MS, CODEX_EVERY_MS, loadConfig, strings,
  collectClaude, collectCodex, collectAgy, bandColor, pctText, span, clock, day, ago,
} from "./usage.js";

const mono = () => settings().font_family ?? "JetBrains Mono";

export default class UsagePanel extends View {
  init(_props, cx) {
    this.busy = false;
    this.cfg = { ...DEFAULTS };
    cx.spawn(async (cx) => { this.cfg = await loadConfig(readTextFile, appHome()); cx.notify(); });
  }

  refresh(cx) {
    if (this.busy || checking()) return;
    this.busy = true;
    cx.notify();
    const cfg = this.cfg, s = strings(cfg.lang), on = (p) => cfg.providers.includes(p);
    cx.spawn(async (cx) => {
      try {
        if (on("antigravity")) setShared(KEYS.agy, await collectAgy(readTextFile, home(), s));
        if (on("claude")) setShared(KEYS.claude, await collectClaude(exec, cfg, s));
        if (on("codex")) setShared(KEYS.codex, await collectCodex(exec, cfg, shared(KEYS.codex), s, appHome()));
      } finally { this.busy = false; cx.notify(); }
    });
  }

  render() {
    const t = theme(), now = Date.now(), s = strings(this.cfg.lang);
    const sections = { claude: () => this.claude(t, now, s), codex: () => this.codex(t, now, s), antigravity: () => this.agy(t, now, s) };
    const shown = this.cfg.providers.filter((p) => sections[p]);
    return v_flex().id("usage-panel").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background)
      .border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(h_flex().h(42).flex_none().px(14).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().child(s.title)))
      .child(v_flex().id("usage-panel-body").flex_1().min_h(0).overflow_y_scrollbar()
        .children(shown.map((p, i) => sections[p]().when(i > 0, (el) => el.border_t(1).border_color(t.border)))))
      .child(this.footer(t, s));
  }

  section(title, tag, warn, t) {
    return h_flex().h(30).gap(8).items_center()
      .child(div().font_semibold().child(title))
      .when(Boolean(tag), (el) => el.child(div().px(5).py(1).rounded(4).border_1().border_color(t.border)
        .text_size(10.5).text_color(warn ? t.ansi3 : t.muted).child(tag)));
  }

  // The common frame of a provider: heading, error line, then its rows.
  block(title, tag, warn, snap, t, s, body) {
    const report = snap?.report ?? null;
    return v_flex().px(14).pt(8).pb(10).gap(2)
      .child(this.section(title, tag, warn, t))
      .when(Boolean(snap?.error), (el) => el.child(div().py(4).text_size(12).text_color(t.ansi1).child(snap.error)))
      .when(!snap, (el) => el.child(div().text_color(t.dim).child(s.loading)))
      .when(Boolean(report), (el) => el
        .child(v_flex().when(report.stale, (el) => el.opacity(0.5)).children(report.windows.map((w) => this.row(w, t, s))))
        .children(body(report)));
  }

  claude(t, now, s) {
    const snap = shared(KEYS.claude), r = snap?.report;
    const tag = !r ? null : r.stale ? s.stale : r.official ? s.official : s.estimate;
    return this.block("Claude", tag, r && (r.stale || !r.official), snap, t, s, (r) => [
      r.pace ? div().pt(4).text_size(12).text_color(t.muted).child(s.pace(Math.round(r.pace.elapsed), Math.round(r.pace.used))) : null,
      !r.official ? div().pt(6).text_size(11.5).text_color(t.ansi3).child(s.estimateNote) : null,
    ].filter(Boolean));
  }

  codex(t, now, s) {
    const snap = shared(KEYS.codex), r = snap?.report;
    const plan = r?.plan ? r.plan.charAt(0).toUpperCase() + r.plan.slice(1) : null;
    return this.block("Codex", !r ? null : r.stale ? s.stale : plan, r?.stale, snap, t, s, (r) => [
      r.resetCredits?.available
        ? div().pt(4).text_size(12).text_color(t.muted).child(s.credits(r.resetCredits.available,
          r.resetCredits.nextExpiresAt ? day(r.resetCredits.nextExpiresAt * 1000) : null))
        : null,
      div().pt(4).text_size(11.5).text_color(r.stale ? t.ansi3 : t.dim).child(s.codexQueried(ago(r.fetchedAt, now, s), CODEX_EVERY_MS / 60000)),
    ].filter(Boolean));
  }

  agy(t, now, s) {
    const snap = shared(KEYS.agy), r = snap?.report;
    return this.block("Antigravity", !r ? null : r.stale ? s.stale : r.plan, r?.stale, snap, t, s, (r) => [
      r.capturedAt ? div().pt(4).text_size(11.5).text_color(r.stale ? t.ansi3 : t.dim).child(s.agyReported(ago(r.capturedAt, now, s), r.stale)) : null,
    ].filter(Boolean))
      .when(Boolean(snap) && !r && !snap.error, (el) => el.child(div().py(4).text_size(12).text_color(t.dim).child(s.agyEmpty)));
  }

  row(w, t, s) {
    const now = Date.now(), color = bandColor(w.pct, t);
    const fill = w.pct == null ? 0 : Math.max(0, Math.min(100, w.pct));
    const note = w.state === "idle" ? s.idle
      : w.state === "rolled" ? s.rolled
      : w.resetsAt ? s.resets(span(w.resetsAt, now, s), clock(w.resetsAt)) : s.noData;
    return v_flex().py(6).gap(5)
      .child(h_flex().gap(8).items_center()
        .child(div().w(24).flex_none().font_family(mono()).text_size(11.5).text_color(t.muted).child(w.tag))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).child(s.win[w.key] ?? w.key))
        .child(div().text_size(13).font_semibold().text_color(color).child(pctText(w.pct))))
      .child(h_flex().gap(8).items_center()
        .child(div().w(24).flex_none())
        .child(div().flex_1().min_w(0).h(6).rounded(3).bg(color + "26")
          .child(div().h_full().rounded(3).bg(color).w(`${fill}%`))))
      .child(h_flex().gap(8)
        .child(div().w(24).flex_none())
        .child(div().text_size(11.5).text_color(t.dim).child(note)));
  }

  footer(t, s) {
    const at = Math.max(0, ...Object.values(KEYS).map((k) => shared(k)?.at ?? 0));
    return h_flex().h(40).flex_none().px(14).gap(8).items_center().border_t(1).border_color(t.border)
      .text_size(11.5).text_color(t.dim)
      .child(div().flex_1().min_w(0).truncate().child(at ? s.updated(clock(at), EVERY_MS / 1000) : ""))
      .child(h_flex().id("usage-panel-refresh").h(26).px(10).items_center().rounded(7).bg(t.raised).text_size(12)
        .text_color(this.busy ? t.dim : t.foreground).cursor_pointer().hover((st) => st.bg(t.hover))
        .on_click((_e, cx) => this.refresh(cx)).child(this.busy ? s.refreshing : s.refresh));
  }
}
