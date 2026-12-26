import { h, icon, store, uuid, today, shift, between, dayText, num, chan, lang, mins, num1, timeText, CHANNELS, STEP, pills, calm, words, country } from "./util.js";
import * as api from "./api.js";
import { CARDS as ALL, PAGES as EVERY, METRICS, leadTag, scrollBars, errorBars } from "./cards.js";
import { bars, table, tipOff, tipBeside } from "./charts.js";
import { loginPage } from "./login.js";

// Cards marked "soon" have no real report yet, so they only exist with sample numbers
const CARDS = Object.fromEntries(Object.entries(ALL).filter(([, c]) => api.demo || !c.soon)), PAGES = EVERY.filter((p) => api.demo || !p.soon);
const root = document.getElementById("app"), framed = (() => { try { return self !== top; } catch { return true; } })();
let me = null, boards = [], view = null, cards = [], fresh = false, edit = null, present = null, els = {};
const F0 = { preset: "30", from: "", to: "", compare: true, lang: "all", channel: "all" };
let f = { ...F0, ...store.get("filters", {}) };

// ---- dates and filters
const QUICK = { 1: "Today", 7: "7 days", 30: "30 days", 90: "90 days" };
let began = null; // the first day with recorded visits. Days before it are left out, because zero there means "not recorded".
function chosen() {
  const t = today();
  if (f.preset === "month") return [t.slice(0, 8) + "01", t];
  if (f.preset === "lastmonth") { const e = shift(t.slice(0, 8) + "01", -1); return [e.slice(0, 8) + "01", e]; }
  if (f.preset === "custom" && f.from && f.to) return [f.from, f.to];
  return [shift(t, 1 - (+f.preset || 30)), t];
}
function range() { const [a, b] = chosen(); return [began && a < began ? (b < began ? b : began) : a, b]; }
// Comparing is only fair when the whole period before was recorded too. The first day itself is not a full day.
const fair = () => { const [a, b] = range(); return !began || shift(a, -between(a, b) - 1) > began; };
// Zoho has leads from before the website was tracked, so these lists use the dates as they were chosen
const ZOHO = ["lead_list", "lead_steps", "branches", "branch_leads", "lead_followups", "call_steps", "lead_box"];
const query = (report, extra = "") => { const [a, b] = ZOHO.includes(report) ? chosen() : range(); return { report, days: Math.min(400, between(a, b) + 1), end: b, lang: f.lang, channel: f.channel, extra }; };
function setFilter(p) { f = { ...f, ...p }; store.set("filters", f); drawFilters(); requestAnimationFrame(() => setTimeout(refresh)); } // the pressed button moves first, then the cards change
const select = (label, value, opts, set) => h("label", { class: "pick" }, h("span", { class: "vh" }, label), h("select", { "aria-label": label, onchange: (e) => set(e.target.value) }, Object.entries(opts).map(([k, t]) => h("option", { value: k, selected: k === String(value) }, t))));
function drawFilters() {
  const [a, b] = range(), channels = Object.fromEntries([["all", "All sources"], ...[...new Set([...CHANNELS, ...(f.channel === "all" ? [] : [f.channel])])].map((c) => [c, chan(c)])]);
  const off = f.lang === "all" && f.channel === "all" && f.preset === "30";
  els.filters.replaceChildren(...[
    pills(f.preset, QUICK, (v) => setFilter({ preset: v }), "Dates"),
    h("button", { type: "button", class: "span" + (QUICK[f.preset] ? "" : " on"), onclick: datesDialog, title: "Choose other dates" }, a === b ? dayText(a) : dayText(a) + " to " + dayText(b)),
    select("Source", f.channel, channels, (v) => setFilter({ channel: v })), select("Page language", f.lang, { all: "Both languages", ar: "Arabic pages", en: "English pages" }, (v) => setFilter({ lang: v })),
    h("label", { class: "check", title: fair() ? null : "There are not enough recorded days before these dates to compare with yet." }, h("input", { type: "checkbox", checked: f.compare && fair(), disabled: !fair(), onchange: (e) => setFilter({ compare: e.target.checked }) }), "Compare"),
    began && chosen()[0] < began ? h("span", { class: "hint" }, "Tracking started on " + dayText(began)) : null,
    off ? null : h("button", { type: "button", class: "btn quiet", onclick: () => setFilter({ ...F0, compare: f.compare }) }, "Clear")].filter(Boolean));
}
function datesDialog() {
  const [a, b] = range(), i1 = h("input", { type: "date", id: "from", value: a, max: today() }), i2 = h("input", { type: "date", id: "to", value: b, max: today() }), err = h("p", { class: "err", role: "alert" });
  const quick = (k, t) => h("button", { type: "button", class: "btn", onclick: () => { setFilter({ preset: k }); d.close(); } }, t);
  const d = dialog("Choose dates", [h("div", { class: "quick" }, quick("month", "This month"), quick("lastmonth", "Last month"), quick("14", "Last 14 days")), h("div", { class: "two" }, h("label", {}, "From", i1), h("label", {}, "To", i2)), err], "Show these dates", () => {
    if (!i1.value || !i2.value || i1.value > i2.value) { err.textContent = "The first date must come before the last date."; return false; }
    if (between(i1.value, i2.value) > 399) { err.textContent = "Please choose 400 days or fewer."; return false; }
    setFilter({ preset: "custom", from: i1.value, to: i2.value });
  }, drawFilters);
}

// ---- pieces: dialog, message, side panel
function dialog(title, body, ok, run, onclose) {
  const err = h("p", { class: "err", role: "alert" });
  const d = h("dialog", { onclose: () => { d.remove(); onclose?.(); }, onclick: (e) => { if (e.target === d) d.close(); } }, h("form", { onsubmit: async (e) => { e.preventDefault(); err.textContent = ""; try { if ((await run?.()) !== false) d.close(); } catch (x) { if (!lost(x)) err.textContent = x.message; } } }, h("h2", {}, title), body, err, h("div", { class: "foot" }, h("button", { type: "button", class: "btn quiet", onclick: () => d.close() }, ok ? "Cancel" : "Close"), ok ? h("button", { class: "btn main" }, ok) : null)));
  document.body.append(d); d.showModal(); return d;
}
let toastT; function toast(t, act, run) { document.querySelector(".toast")?.remove(); const e = h("div", { class: "toast", role: "status" }, t, act ? h("button", { type: "button", onclick: () => { run(); e.remove(); } }, act) : null); document.body.append(e); clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 6000); }
function panel(title, sub, { wide, back } = {}) {
  document.querySelector("dialog.side")?.close();
  const body = h("div", { class: "sb" }, h("p", { class: "wait" }, "Loading…")), d = h("dialog", { class: "side" + (wide ? " leadbox" : ""), onclose: () => { tipOff(); d.remove(); }, onclick: (e) => { if (e.target === d) d.close(); } }, h("div", { class: "in" }, h("header", {}, back ? h("button", { type: "button", class: "ib", "aria-label": "Back to the list", title: "Back to the list", onclick: back }, icon("left")) : null, h("div", { class: "ht" }, h("h2", { dir: "auto" }, title), h("p", {}, sub)), h("button", { type: "button", class: "ib", "aria-label": "Close", onclick: () => d.close() }, icon("close"))), body));
  document.body.append(d); d.showModal(); return body;
}
function lost(e) { if (e instanceof api.SignIn) { document.querySelectorAll("dialog").forEach((d) => d.close()); signInPage("Please sign in again."); return true; } return false; }
const fail = (el, e, again) => { if (!lost(e)) el.replaceChildren(h("div", { class: "empty" }, h("p", {}, e.message), again && h("button", { type: "button", class: "btn", onclick: again }, "Try again"))); };

const BIG = ["session_start", "form_submit", "zoho_lead_created", "intro_paid", "member_paid"];
const stepsList = (steps) => h("ol", { class: "steps" }, steps.map((r) => {
    const p = (r.detail || "").split(" | "); let main = STEP[r.step] || r.step, sub = r.path || "";
    if (r.step === "session_start") { main += " from " + chan(p[0]); sub = [r.path, p[api.demo ? 3 : 1] && "campaign " + p[api.demo ? 3 : 1]].filter(Boolean).join(", "); }
    else if (r.step === "page_view") { main = "Opened “" + (p[0] || r.path) + "”"; sub = [r.path, parseInt(p[1], 10) ? mins(parseInt(p[1], 10)) : null, parseInt(p[2], 10) ? "scrolled " + parseInt(p[2], 10) + "%" : null].filter(Boolean).join(", "); }
    else if (r.step === "zoho_lead_created") sub = "Source in Zoho: " + ((api.demo ? p.length > 1 : true) && p[0] ? p[0] : "empty");
    else if (r.step.endsWith("_paid")) sub = +p[0] ? num(+p[0]) + " SAR" : "";
    else if (r.element_name && !r.step.startsWith("form")) main += ": " + r.element_name;
    return h("li", { class: BIG.includes(r.step) ? "big" : "" }, h("time", {}, timeText(r.at)), h("div", {}, h("b", { dir: "auto" }, main), sub ? h("span", { dir: "auto" }, sub) : null));
}));
async function openLead(id, back) {
  const el = panel(id, "The whole journey, in Riyadh time", { back });
  try {
    const [[l], steps] = await Promise.all([api.report(query("lead_story", id)), api.report(query("lead_journey", id))]);
    if (!l || l.crm_lead_id !== id) throw new Error("This lead was not found.");
    const calls = h("div", {}, h("p", { class: "count" }, "Loading…")), d = (n) => (n == null ? "Not yet" : n < 1 ? "Same day" : num1(n) + (n === 1 ? " day" : " days"));
    el.replaceChildren(h("p", { class: "lt" }, leadTag(l.status), l.paid_total ? h("b", {}, num(l.paid_total) + " SAR paid") : null, zohoLink(id) || null), h("dl", { class: "facts" }, [["First source", chan(l.first_touch_channel)], ["Last source", chan(l.last_touch_channel)], ["Source in Zoho", l.zoho_lead_source || "Empty"], ["Visits before the form", num(l.visits_before_lead)], ["First visit to lead", d(l.days_visit_to_lead)], ["Lead to paid intro", d(l.days_lead_to_intro)], ["Lead to member", d(l.days_lead_to_member)]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))),
      h("h3", {}, "Calls in Zoho"), calls, h("h3", {}, "On the website"), stepsList(steps));
    callsOf(calls, id);
  } catch (e) { fail(el, e); }
}
// The calls load by themselves: if they are missing, the rest of the lead still shows.
async function callsOf(el, id) {
  const say = (t) => h("p", { class: "count" }, t);
  try {
    const [[s], list] = await Promise.all([api.report(query("call_status")), api.report(query("lead_calls", id))]);
    if (!s?.ready) return el.replaceChildren(say("Calls are not copied from Zoho yet."));
    const calls = list.filter((r) => r.kind !== "marked"), marked = list.length - calls.length, last = calls.at(-1), ours = (r) => r.kind !== "before" && !/inbound|incoming|missed/i.test(r.direction || ""), days = new Map(), talked = calls.filter((r) => r.seconds > 0).length, until = `Calls since ${dayText(s.since)}${s.copied_until ? ", copied until " + timeText(s.copied_until) : ""}.`;
    if (!list.length) return el.replaceChildren(say("No call found for this lead. " + until));
    let nr = 0; const dayCount = (rows) => { const m = rows.filter((r) => r.kind === "marked").length, c = rows.length - m; return [c || !m ? `${num(c)} ${c === 1 ? "call" : "calls"}` : null, m ? `${num(m)} marked as done` : null].filter(Boolean).join(", "); };
    for (const r of list) { const k = dayText(r.called_at); days.set(k, [...(days.get(k) || []), { ...r, name: r.kind === "marked" ? "Follow-up marked as done" : ours(r) ? `Follow-up ${++nr}` : r.kind === "before" ? "Call before they became a lead" : "Call from the lead" }]); }
    const callRow = (r) => h("li", {}, h("time", {}, timeText(r.called_at)), h("div", {}, h("b", { dir: "auto" }, r.name + (r.result ? ": " + r.result : "")), h("span", {}, r.kind === "marked" ? "Planned for this time, no phone call in Zoho" : [r.direction, r.seconds ? mins(r.seconds) : "no talk time"].filter(Boolean).join(", "))));
    el.replaceChildren(h("dl", { class: "facts" }, [["Follow-ups, goal 7", num(calls.filter(ours).length)], ["Days called", num(new Set(calls.filter(ours).map((r) => dayText(r.called_at))).size)], ["All phone calls", num(calls.length)], ["With talk time", num(talked)], ["Marked as done, no call", num(marked)], ["First call", last ? timeText(calls[0].called_at) : "Not yet"], ["Last call", last ? timeText(last.called_at) : "Not yet"]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))),
      ...[...days].flatMap(([day, rows]) => [h("h4", { class: "day" }, `${day}: ${dayCount(rows)}`), h("ol", { class: "steps" }, rows.map(callRow))]), say(until));
  } catch (e) { if (!lost(e)) el.replaceChildren(say("The calls could not be loaded.")); }
}
// The leads behind a number. what and value: see rpt_lead_box.
const WHAT = { all: "All leads", open: "Open", waiting: "No status yet", won: "Won", lost: "Lost", intro: "Paid intro", member: "Members" }, ONLY = { chosen: "Branch chosen", blank: "Not paid, no status yet", follow: "In follow-up", step: "Follow-up step" };
const OUT = { open: "Open", won: "Won", lost: "Lost" }, zohoLink = (id) => /^\d{12,}$/.test(id) && h("a", { class: "btn", href: "https://crm.zoho.com/crm/tab/Leads/" + id, target: "_blank", rel: "noopener noreferrer" }, "Open in Zoho");
function openBox(what = "all", value = "") {
  const again = () => openBox(what, value), [a, b] = chosen(), place = what === "step" ? "" : value, name = what === "step" ? value : ONLY[what] || WHAT[what];
  const el = panel(place ? `${name}, ${place}` : name, "Leads created " + (a === b ? "on " + dayText(a) : `from ${dayText(a)} to ${dayText(b)}`), { wide: 1 });
  const line = (t, v, cls) => h("div", { class: cls }, h("dt", {}, t), h("dd", { dir: "auto" }, v));
  const card = (r) => h("li", {},
    h("header", {}, h("button", { type: "button", class: "link id", onclick: () => openLead(r.crm_lead_id, again) }, r.crm_lead_id), h("span", { class: "tag o-" + r.outcome }, OUT[r.outcome]), r.status !== "Lead" ? leadTag(r.status) : null, zohoLink(r.crm_lead_id)),
    h("dl", {}, line("Became a lead", timeText(r.created_time)), line("Branch", r.branch + (r.confirmed || r.branch === "No branch in Zoho" ? "" : " (may be the default)")), line("Follow-up in Zoho", r.zoho_status || "No status yet"),
      line("Calls", r.calls == null ? "Not known, before 23 Dec" : r.calls ? `${num(r.calls)}, last ${timeText(r.last_call_at)}` : "No call yet"), line("Last call result", r.last_result || "–"), line("First source", chan(r.channel)),
      line("Form or first page", r.form_page || "–"), line("Intro paid", r.intro_paid_at ? dayText(r.intro_paid_at) : "Not yet"), line("Member since", r.member_paid_at ? dayText(r.member_paid_at) : "Not yet"),
      r.paid ? line("Paid", num(r.paid) + " SAR") : null, r.lost_reason ? line("Why lost", r.lost_reason) : null));
  const load = async (k) => {
    what = k;
    try {
      const l = await api.report(query("lead_box", k + "|" + value)), t = l[0] || {}, all = t.people || 0, list = h("ol", { class: "people" }), more = h("div", { class: "more" }), count = h("span", { class: "count" }); let q = "", n = 25;
      const draw = () => {
        const r = q ? l.filter((x) => [x.crm_lead_id, x.branch, x.zoho_status, x.last_result, x.form_page, chan(x.channel), x.lost_reason].join(" ").toLowerCase().includes(q)) : l;
        count.textContent = q ? `${num(r.length)} found` : all > l.length ? `Newest ${num(l.length)} of ${num(all)}` : num(all) + (all === 1 ? " lead" : " leads");
        list.replaceChildren(...(r.length ? r.slice(0, n).map(card) : [h("li", { class: "empty" }, q ? "Nothing matches your search." : "No leads here in these dates.")]));
        more.replaceChildren(...(r.length > n ? [h("button", { type: "button", class: "btn quiet", onclick: () => { n += 50; draw(); } }, `Show more (${num(r.length - n)} left)`)] : []));
      };
      if (WHAT[k]) el.closest("dialog").querySelector("h2").textContent = place ? `${WHAT[k]}, ${place}` : WHAT[k];
      el.replaceChildren(...[h("dl", { class: "facts four" }, line("Leads", num(all)), line("Called", num(t.n_called || 0)), line("Not paid and not called", num(t.n_uncalled || 0)), line("Paid", t.n_paid ? `${num(t.n_paid)} for ${num(t.n_money)} SAR` : "0")),
        h("div", { class: "tools" }, WHAT[k] ? pills(k, WHAT, load, "Which leads") : null, count, h("input", { type: "search", placeholder: "Find a Zoho number, page or status", "aria-label": "Find a lead", oninput: (e) => { q = e.target.value.trim().toLowerCase(); n = 25; draw(); } })), list, more].filter(Boolean)); draw();
    } catch (e) { fail(el, e, () => load(k)); }
  };
  load(what);
}
async function openPerson(r) {
  if (r.crm_lead_id) return openLead(r.crm_lead_id);
  const el = panel("Visitor " + r.code, "Every step on the website, in Riyadh time");
  try {
    const steps = await api.report(query("person_journey", r.person));
    el.replaceChildren(h("dl", { class: "facts" }, [["First visit", timeText(r.first_visit_at)], ["Last visit", timeText(r.last_visit_at)], ["Visits", num(r.all_visits)], ["Source", chan(r.channel)], ["Device", words(r.device)], ["Country", country(r.country)]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))), stepsList(steps));
  } catch (e) { fail(el, e); }
}
async function openPage(p) {
  const el = panel(p, "Landing page details for the chosen dates");
  try {
    const [all, btn, src, scr, errs] = await Promise.all([api.report(query("landing_detail")), api.report(query("page_buttons", p)), api.report(query("page_sources", p)), api.report(query("page_scroll", p)), api.report(query("form_errors", p))]), r = all.find((x) => x.landing_path === p) || {};
    const b1 = h("div"), b2 = h("div"), b3 = h("div"), b4 = h("div");
    el.replaceChildren(h("dl", { class: "facts" }, [["Visitors", num(r.visitors)], ["Leads", num(r.leads)], ["Leads per 100 visitors", num1(r.lead_rate_pct)], ["Paid intros", num(r.intros)], ["New members", num(r.members)], ["Contacted us", num1(r.acted_pct) + "%"], ["Time on this page", mins(r.avg_active_seconds)], ["Left without a second page", num(r.one_page_pct) + "%"], ["Forms started", num(r.forms_started)], ["Forms with an error", r.forms_started ? num1(r.error_rate_pct) + "%" : "–"], ["Campaign", r.campaign || "–"]].map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))), h("h3", {}, "How far people scroll"), b3, h("h3", {}, "Form errors"), b4, h("h3", {}, "Most pressed on this page"), b1, h("h3", {}, "Where its visits come from"), b2);
    bars(b1, btn.filter((x) => x.landing_path === p), { name: (x) => x.name, value: (x) => x.clicks }); bars(b2, src.filter((x) => x.landing_path === p), { name: (x) => chan(x.channel), value: (x) => x.visits });
    scrollBars(b3, scr); errorBars(b4, errs);
  } catch (e) { fail(el, e); }
}

// ---- goals: set for 30 days, scaled to the chosen dates
const mineFirst = (list) => list.sort((a, b) => (b.owner_id === me.id && !b.shared) - (a.owner_id === me.id && !a.shared));
const saved = (kind, page) => mineFirst(boards.filter((b) => b.config?.kind === kind && (!page || b.config.page === page)))[0];
function goal(k) { const g = saved("goals")?.config.goals?.[k]; return g > 0 ? (METRICS[k].of ? g : (g * query("x").days) / 30) : null; }
async function save(b) { await api.call("board_save", { board: { id: b.id, name: b.name, config: b.config, shared: !!b.shared } }); boards = [...boards.filter((x) => x.id !== b.id), { ...b, owner_id: b.owner_id || me.id }]; }
function goalsDialog() {
  const cur = saved("goals"), ks = ["leads", "intros", "members", "revenue", "lead_rate"], inp = {}, admin = me.role === "admin", team = h("input", { type: "checkbox", checked: admin && (!cur || cur.shared) });
  dialog("Goals for 30 days", [h("p", {}, "A goal shows as a bar under the number. It adjusts by itself when you choose fewer or more days."), h("div", { class: "two" }, ks.map((k) => h("label", {}, METRICS[k].name + (METRICS[k].unit ? ", " + METRICS[k].unit : ""), (inp[k] = h("input", { type: "number", id: "goal-" + k, min: 0, step: "any", value: cur?.config.goals?.[k] ?? "" }))))), admin ? h("label", { class: "check" }, team, "Use for the whole team") : null], "Save goals", async () => {
    const same = boards.find((b) => b.config?.kind === "goals" && !!b.shared === team.checked && (b.shared || b.owner_id === me.id));
    await save({ id: same?.id || uuid(), owner_id: same?.owner_id, name: "Goals", shared: team.checked, config: { kind: "goals", goals: Object.fromEntries(ks.map((k) => [k, +inp[k].value || 0])) } }); paint(); toast("Goals saved.");
  });
}

// ---- cards on the page
const safeCards = (list) => (Array.isArray(list) ? list : []).filter((c) => CARDS[c?.type]).slice(0, 60).map((c) => ({ i: c.i || uuid(), type: c.type, w: Math.min(12, Math.max(2, +c.w || CARDS[c.type].w)), h: Math.min(20, Math.max(2, +c.h || CARDS[c.type].h)), title: typeof c.title === "string" ? c.title.slice(0, 80) : undefined, opt: { ...(c.opt || {}) } }));
const needs = (c) => { const n = CARDS[c.type].needs; return (typeof n === "function" ? n(c.opt) : n).map((x) => (Array.isArray(x) ? x : [x, ""])); };
const titleOf = (c, d) => c.title || CARDS[c.type].name?.(c.opt, d) || CARDS[c.type].title;
const node = new Map(); // card id -> { el, body, data }
const ro = new ResizeObserver((all) => { for (const { target } of all) { const n = node.get(target.dataset.i); if (n?.data && Math.abs(n.w - target.clientWidth) + Math.abs(n.hh - target.clientHeight) > 3 && (!target.hasChildNodes() || target.querySelector("svg[role=img]"))) drawSoon(n); } }); // only charts need a new drawing, lists fit by themselves
// Only cards on or near the screen are drawn, a few per frame, so a click never waits for the whole page. The others are drawn when they come near.
let eye = null, queue = [];
const watch = () => { eye?.disconnect(); queue = []; eye = new IntersectionObserver((all) => { for (const { target, isIntersecting } of all) { const n = node.get(target.dataset.id); if (!n) continue; n.near = isIntersecting; if (isIntersecting && n.due) drawSoon(n); } }, { root: els.main, rootMargin: "500px 0px" }); };
function drawSoon(n) { n.due = true; if (!n.near || queue.includes(n)) return; queue.push(n); if (queue.length === 1) requestAnimationFrame(drawQueue); }
function drawQueue() { const t0 = performance.now(); while (queue.length && performance.now() - t0 < 12) { const n = queue.shift(); if (n.due && node.get(n.c.i) === n) { n.due = false; drawCard(n.c); } } if (queue.length) requestAnimationFrame(drawQueue); }
// Paper has no scrolling: draw every waiting card first
addEventListener("beforeprint", () => { for (const n of node.values()) if (n.due) { n.due = n.fresh = false; drawCard(n.c); } }); // not fresh: no numbers counting up from 0
function context(c) { return { id: c.i, opt: c.opt, f, days: query("x").days, from: chosen()[0], to: chosen()[1], compare: f.compare && fair(), goal, openBox, openLead: (id) => openLead(id), openPerson, openPage, setGoals: goalsDialog, go: (p) => { location.hash = p; }, setFilter, setOpt: (o) => { c.opt = { ...c.opt, ...o }; loadCard(c); } }; }
function drawCard(c) { const n = node.get(c.i); if (!n?.data) return; n.w = n.body.clientWidth; n.hh = n.body.clientHeight; if (!n.w) return; n.title.textContent = titleOf(c, n.data); const first = n.fresh; n.fresh = false; if (first) { n.el.classList.add("enter"); setTimeout(() => n.el.classList.remove("enter"), 1500); } try { CARDS[c.type].draw(n.body, n.data, context(c)); if (first) countUp(n.body); } catch (e) { console.error(c.type, e); n.body.replaceChildren(h("p", { class: "empty" }, "This card could not be drawn.")); } }
async function loadCard(c) {
  const n = node.get(c.i); if (!n) return; const turn = (n.turn = (n.turn || 0) + 1); if (!(CARDS[c.type].live && n.data)) n.el.classList.add("busy");
  try { const list = needs(c), r = await Promise.all(list.map(([a, b]) => api.report(query(a, b)))); if (n.turn !== turn) return; n.data = Object.fromEntries(list.map(([a], i) => [a, r[i]])); n.el.classList.remove("busy"); drawSoon(n); }
  catch (e) { if (n.turn !== turn) return; n.el.classList.remove("busy"); n.data = null; fail(n.body, e, () => loadCard(c)); }
}
function countUp(el) {
  for (const e of el.querySelectorAll(".kv,.big,.lead b")) { const t = e.firstChild, m = t?.nodeType === 3 && /^[\d,]+(\.\d+)?/.exec(t.data); if (!m) continue; const end = t.data, to = +m[0].replace(/,/g, ""), dp = m[1] ? m[1].length - 1 : 0, t0 = performance.now(), step = (now) => { if (!e.isConnected) return; const p = Math.min(1, (now - t0) / 900), v = to * (1 - (1 - p) ** 4); t.data = p < 1 ? v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }) + end.slice(m[0].length) : end; if (p < 1) requestAnimationFrame(step); }; if (to) { t.data = "0" + end.slice(m[0].length); requestAnimationFrame(step); } }
}
function refresh() { tipOff(); cards.forEach(loadCard); drawStamp(); }
function makeCard(c) {
  const T = CARDS[c.type], title = h("h2", { dir: "auto" }, titleOf(c)), body = h("div", { class: "body", "data-i": c.i }), tip = T.tip?.(c.opt) || T.help;
  const el = h("section", { class: "card t-" + c.type + (T.bare ? " bare" : ""), "data-id": c.i, "aria-label": titleOf(c) }, h("header", {}, title, tip ? h("button", { type: "button", class: "q", "aria-label": "What is this?", onclick: (e) => { e.stopPropagation(); pop(e.currentTarget, h("p", {}, tip)); } }, "?") : null, h("button", { type: "button", class: "ib dots", "aria-label": "More for this card", onclick: (e) => { e.stopPropagation(); cardMenu(e.currentTarget, c); } }, icon("more"))), body);
  node.set(c.i, { c, el, body, title, fresh }); size(c); ro.observe(body); eye.observe(el); if (edit) dress(c); return el;
}
const size = (c) => { const e = node.get(c.i).el; e.style.setProperty("--w", c.w); e.style.setProperty("--m", Math.min(6, Math.max(c.w <= 3 ? 2 : 3, Math.ceil(c.w / 2) + (c.w > 4 ? 3 : 0)))); e.style.setProperty("--h", c.h); e.classList.toggle("small", c.w <= 3); };
function paint() { ro.disconnect(); watch(); node.clear(); tipOff(); els.grid.classList.toggle("editing", !!edit); els.grid.replaceChildren(...cards.map(makeCard)); if (fresh) { fresh = false; [...els.grid.children].slice(0, 14).forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(26px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: i * 45, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })); } if (!cards.length) els.grid.replaceChildren(h("div", { class: "blank" }, h("p", {}, "This board is empty."), h("button", { type: "button", class: "btn main", onclick: () => { if (!edit) startEdit(); library(); } }, icon("plus"), "Add the first card"))); cards.forEach(loadCard); }

function pop(at, ...kids) {
  document.querySelector(".pop")?.remove();
  const p = h("div", { class: "pop" }, kids), r = at.getBoundingClientRect(); document.body.append(p);
  p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, r.right - p.offsetWidth)) + "px"; p.style.top = (r.bottom + p.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - p.offsetHeight - 4) : r.bottom + 4) + "px"; p.querySelector("button")?.focus();
  const off = (e) => { if (e.type === "keydown" ? e.key === "Escape" : true) { p.remove(); removeEventListener("click", off); removeEventListener("keydown", off); if (e.type === "keydown") at.focus(); } };
  setTimeout(() => { addEventListener("click", off); addEventListener("keydown", off); });
}
const item = (ic, t, run) => h("button", { type: "button", onclick: run }, icon(ic), t);
function cardMenu(at, c) {
  const T = CARDS[c.type], n = node.get(c.i);
  pop(at, T.needs.length !== 0 && n.data ? item("board", "Show the numbers", () => numbers(c)) : null, T.needs.length !== 0 && n.data && !framed ? item("down", "Download for Excel", () => download(c)) : null, item("edit", "Change this card", () => { if (!edit) startEdit(); settings(c); }), edit ? null : item("grip", "Move or resize cards", startEdit));
}
const rowsOf = (c) => { const r = CARDS[c.type].rows(node.get(c.i).data, c.opt, context(c)); return { cols: r[0] ? Object.keys(r[0]) : [], r }; };
const csv = (c, sep) => { const { cols, r } = rowsOf(c), q = (v) => { let t = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t]/.test(t)) t = "'" + t; return sep === "," ? '"' + t.replace(/"/g, '""') + '"' : t.replace(/[\t\n]/g, " "); }; return [cols.join(sep), ...r.map((x) => cols.map((k) => q(x[k])).join(sep))].join("\r\n"); };
function download(c) { const a = h("a", { href: URL.createObjectURL(new Blob(["\ufeff" + csv(c, ",")], { type: "text/csv" })), download: (api.demo ? "SAMPLE " : "") + titleOf(c).replace(/[^\w \u0600-\u06ff-]/g, "") + " " + range().join(" to ") + ".csv" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
function numbers(c) {
  const { cols, r } = rowsOf(c), d = dialog(titleOf(c, node.get(c.i).data), [h("div", { class: "scroll nums" }, h("table", {}, h("thead", {}, h("tr", {}, cols.map((k) => h("th", {}, k.replace(/_/g, " "))))), h("tbody", {}, r.slice(0, 500).map((x) => h("tr", {}, cols.map((k) => h("td", { dir: "auto" }, x[k] == null ? "–" : typeof x[k] === "number" ? num1(x[k]) : String(x[k]))))))))]); d.classList.add("wide");
  d.querySelector(".foot").prepend(h("button", { type: "button", class: "btn", onclick: async (e) => { const b = e.target; try { await navigator.clipboard.writeText(csv(c, "\t")); b.textContent = "Copied. Paste it into Excel."; } catch { b.textContent = "Copying is not allowed here"; } } }, "Copy for Excel"));
}

// ---- customising
const snap = () => JSON.stringify(cards);
function startEdit() { if (edit) return; edit = { was: snap(), undo: [] }; root.classList.add("edit"); els.grid.classList.add("editing"); cards.forEach(dress); drawBar(); }
function remember() { edit.undo.push(snap()); if (edit.undo.length > 40) edit.undo.shift(); drawBar(); }
function undo() { const p = edit.undo.pop(); if (p) { cards = safeCards(JSON.parse(p)); paint(); drawBar(); } }
function stopEdit(keep) { if (!edit) return; const was = edit.was; edit = null; root.classList.remove("edit"); if (!keep) cards = safeCards(JSON.parse(was)); paint(); drawBar(); }
function dress(c) {
  const n = node.get(c.i), b = (ic, t, run) => h("button", { type: "button", class: "ib", title: t, "aria-label": t, onclick: run }, typeof ic === "string" && ic.length > 1 ? icon(ic) : ic);
  const step = (d) => { const i = cards.indexOf(c), j = i + d; if (j < 0 || j >= cards.length) return; remember(); cards.splice(i, 1); cards.splice(j, 0, c); flip(() => (d < 0 ? n.el.previousElementSibling.before(n.el) : n.el.nextElementSibling.after(n.el))); }, wide = (d) => { remember(); c.w = Math.min(12, Math.max(2, c.w + d)); flip(() => size(c)); };
  n.el.append(h("div", { class: "cover", onpointerdown: (e) => drag(e, c) }, h("div", { class: "hand", title: "Drag to move" }, icon("grip")), h("div", { class: "acts" }, b("left", "Move earlier", () => step(-1)), b("right", "Move later", () => step(1)), b("−", "Narrower", () => wide(-1)), b("+", "Wider", () => wide(1)), b("edit", "Settings", () => settings(c)), b("close", "Remove", () => { remember(); cards = cards.filter((x) => x !== c); flip(() => n.el.remove()); node.delete(c.i); if (!cards.length) paint(); })), h("div", { class: "pull", title: "Pull to resize", onpointerdown: (e) => resize(e, c) })));
}
function flip(run) { const a = new Map(cards.map((c) => [c.i, node.get(c.i)?.el.getBoundingClientRect()])); run(); if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; for (const c of cards) { const e = node.get(c.i)?.el, p = a.get(c.i); if (!e || !p || e.classList.contains("moving")) continue; const q = e.getBoundingClientRect(), x = p.left - q.left, y = p.top - q.top; if (x || y) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], { duration: 180, easing: "ease-out" }); } }
function drag(e, c) {
  if (e.target.closest("button,.pull") || e.button > 0 || (e.pointerType === "touch" && !e.target.closest(".hand"))) return;
  e.preventDefault(); const n = node.get(c.i), r = n.el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; let ghost, last = e, timer;
  const over = () => {
    const t = document.elementsFromPoint(last.clientX, last.clientY).map((x) => x.closest?.("#grid > .card")).find((x) => x && x !== n.el); if (!t || t.getAnimations().length) return;
    const kids = [...els.grid.children], b = t.getBoundingClientRect(), later = kids.indexOf(t) > kids.indexOf(n.el);
    if (later ? last.clientX > b.left + b.width * 0.35 || last.clientY > b.top + b.height * 0.5 : last.clientX < b.left + b.width * 0.65 || last.clientY < b.top + b.height * 0.5) flip(() => (later ? t.after(n.el) : t.before(n.el)));
  };
  const move = (m) => { last = m; if (!ghost) { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return; remember(); ghost = h("div", { class: "ghost", style: { width: r.width + "px", height: Math.min(r.height, 220) + "px" } }, h("b", {}, titleOf(c, n.data))); document.body.append(ghost); n.el.classList.add("moving"); timer = setInterval(() => { const y = last.clientY < 90 ? -14 : last.clientY > innerHeight - 70 ? 14 : 0; if (y) { els.main.scrollBy(0, y); over(); } }, 16); } ghost.style.transform = `translate(${m.clientX - dx}px,${m.clientY - Math.min(dy, 200)}px)`; over(); };
  const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); clearInterval(timer); if (!ghost) return; ghost.remove(); n.el.classList.remove("moving"); const o = [...els.grid.children].map((x) => x.dataset.id); cards.sort((a, b) => o.indexOf(a.i) - o.indexOf(b.i)); };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
}
function resize(e, c) {
  e.preventDefault(); e.stopPropagation(); remember(); const n = node.get(c.i), r = n.el.getBoundingClientRect(), g = getComputedStyle(els.grid), gap = parseFloat(g.columnGap), cols = g.gridTemplateColumns.split(" ").length, cw = (els.grid.clientWidth + gap) / cols, rh = parseFloat(g.gridAutoRows) + gap;
  const move = (m) => { const w = Math.round((m.clientX - r.left + gap) / cw), hh = Math.round((m.clientY - r.top + gap) / rh); if (cols === 12) c.w = Math.min(12, Math.max(2, w)); c.h = Math.min(20, Math.max(3, hh)); size(c); };
  const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); }; addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
}
function settings(c) {
  const T = CARDS[c.type], t = h("input", { id: "card-title", value: c.title || "", placeholder: titleOf({ ...c, title: "" }, node.get(c.i)?.data), maxLength: 80 }), sel = {}, txt = T.text && h("textarea", { id: "card-text", rows: 5, maxLength: 1500, value: c.opt.text || "" });
  dialog("Card settings", [h("label", {}, "Title", t), Object.entries(T.opts || {}).map(([k, o]) => h("label", {}, { metric: "What to show", by: "Group by", stage: "Which step", way: "How to count" }[k] || k, (sel[k] = h("select", { id: "card-" + k }, Object.entries(o).map(([v, n]) => h("option", { value: v, selected: v === (c.opt[k] || Object.keys(o)[k === "metric" && c.type === "kpi" ? 2 : 0]) }, n)))))), txt ? h("label", {}, "Text", txt) : null], "Save", () => { remember(); c.title = t.value.trim() || undefined; for (const k in sel) c.opt[k] = sel[k].value; if (txt) c.opt.text = txt.value; paint(); });
}
function library() {
  const groups = Map.groupBy ? Map.groupBy(Object.entries(CARDS), ([, v]) => v.group) : Object.entries(CARDS).reduce((m, x) => m.set(x[1].group, [...(m.get(x[1].group) || []), x]), new Map());
  const d = dialog("Add a card", [h("div", { class: "lib" }, [...groups].map(([g, l]) => h("section", {}, h("h3", {}, g), l.map(([type, T]) => h("button", { type: "button", onclick: () => { remember(); const c = safeCards([{ type }])[0]; cards.push(c); d.close(); if (cards.length === 1) paint(); else { els.grid.append(makeCard(c)); loadCard(c); } node.get(c.i).el.scrollIntoView({ block: "center" }); if (T.opts || T.text) settings(c); else toast(`“${T.title}” was added at the end.`); } }, h("b", {}, T.title), h("span", {}, T.help || ""))))))]); d.classList.add("wide");
}
const pack = () => cards.map(({ i, type, w, h: hh, title, opt }) => ({ i, type, w, h: hh, ...(title ? { title } : {}), ...(Object.keys(opt).length ? { opt } : {}) }));
async function done() {
  if (snap() === edit.was) return stopEdit(true);
  const v = view, own = v.board && (v.board.owner_id === me.id || (v.board.shared && me.role === "admin"));
  try {
    if (v.page) { const mine = boards.find((b) => b.config?.kind === "page" && b.config.page === v.page.id && b.owner_id === me.id && !b.shared); await save({ id: mine?.id || uuid(), name: v.page.name, shared: false, config: { kind: "page", page: v.page.id, cards: pack() } }); }
    else if (own) await save({ ...v.board, config: { ...v.board.config, cards: pack() } });
    else return saveAs();
    stopEdit(true); drawNav(); if (v.board) view.board = boards.find((b) => b.id === v.board.id); toast(v.page ? "Saved. Only you see this version." : v.board.shared ? "Saved for the whole team." : "Saved.");
  } catch (e) { if (!lost(e)) toast(e.message); }
}
function saveAs(blank) {
  const name = h("input", { id: "board-name", required: true, maxLength: 60, placeholder: "For example: Weekly meeting" }), keep = h("input", { type: "checkbox" }), team = h("input", { type: "checkbox" });
  dialog(blank ? "New board" : "Save as a new board", [h("label", {}, "Name", name), h("label", { class: "check" }, keep, "Always open with the dates and filters I use now"), me.role === "admin" ? h("label", { class: "check" }, team, "Show it to the whole team") : null], "Save board", async () => {
    const b = { id: uuid(), name: name.value.trim(), shared: team.checked, config: { kind: "board", cards: blank ? [] : pack(), ...(keep.checked ? { filters: f } : {}) } }; if (!b.name) return false;
    await save(b); if (edit) stopEdit(false); drawNav(); location.hash = "board-" + b.id; if (blank) setTimeout(() => { startEdit(); library(); }, 50); else toast(`“${b.name}” is in your menu now.`);
  });
}
async function teamDefault() { try { const old = boards.find((b) => b.config?.kind === "page" && b.config.page === view.page.id && b.shared); await save({ id: old?.id || uuid(), owner_id: old?.owner_id || me.id, name: view.page.name, shared: true, config: { kind: "page", page: view.page.id, cards: pack() } }); const mine = boards.find((b) => b.config?.kind === "page" && b.config.page === view.page.id && !b.shared && b.owner_id === me.id); if (mine) { await api.call("board_delete", { id: mine.id }); boards = boards.filter((b) => b !== mine); } stopEdit(true); toast("Saved. The whole team now starts with this version."); } catch (e) { if (!lost(e)) toast(e.message); } }
async function reset() {
  const mine = boards.find((b) => b.config?.kind === "page" && b.config.page === view.page.id && b.owner_id === me.id && !b.shared);
  try { if (mine) { await api.call("board_delete", { id: mine.id }); boards = boards.filter((b) => b !== mine); } if (edit) stopEdit(false); show(); toast("Back to the first version."); } catch (e) { if (!lost(e)) toast(e.message); }
}
function boardMenu(at) {
  const b = view.board, own = b && (b.owner_id === me.id || (b.shared && me.role === "admin"));
  pop(at, item("board", "Save as a new board", () => saveAs()), item("target", "Set goals", goalsDialog), view.page && saved("page", view.page.id) && !saved("page", view.page.id).shared ? item("undo", "Reset my version", reset) : null, framed ? null : item("down", "Print or save as PDF", () => print()),
    own ? item("edit", "Rename board", () => { const n = h("input", { id: "board-rename", value: b.name, maxLength: 60, required: true }); dialog("Rename board", [h("label", {}, "Name", n)], "Save", async () => { await save({ ...b, name: n.value.trim() || b.name }); drawNav(); show(); }); }) : null,
    own ? item("close", "Delete board", () => dialog("Delete “" + b.name + "”?", [h("p", {}, b.shared ? "It disappears for the whole team. The numbers are not touched." : "The numbers are not touched.")], "Delete board", async () => { await api.call("board_delete", { id: b.id }); boards = boards.filter((x) => x.id !== b.id); drawNav(); location.hash = "overview"; })) : null);
}

// ---- the frame around the cards
function drawBar() {
  const B = (ic, t, run, cls = "") => h("button", { type: "button", class: "btn " + cls, onclick: run }, icon(ic), h("span", {}, t));
  els.bar.replaceChildren(...(edit ? [h("p", { class: "hint" }, "Drag a card to move it. Pull its corner to resize it."), B("plus", "Add card", library), h("button", { type: "button", class: "btn", disabled: !edit.undo.length, onclick: undo }, icon("undo"), h("span", {}, "Undo")), h("button", { type: "button", class: "btn quiet", onclick: () => stopEdit(false) }, "Cancel"), view.page && me.role === "admin" ? h("button", { type: "button", class: "btn", onclick: teamDefault }, "Save for team") : null, h("button", { type: "button", class: "btn main", onclick: done }, view.page ? "Save for me" : "Save")] : [B("edit", "Customise", startEdit), B("play", "Present", startPresent), h("button", { type: "button", class: "ib", "aria-label": "More for this board", onclick: (e) => { e.stopPropagation(); boardMenu(e.currentTarget); } }, icon("more"))]).filter(Boolean));
  els.top.classList.toggle("on", !!edit);
}
const narrow = () => innerWidth <= 900; // the open panel then lies over the page instead of beside it
const isOn = (id) => (view?.id === id ? "page" : null), say = (el) => { const t = el.getAttribute("data-t"); if (t && !root.classList.contains("wide")) { const r = el.getBoundingClientRect(); tipBeside(r.right + 14, r.top + r.height / 2, t); } };
const link = (id, ic, t, extra) => h("a", { href: "#" + id, "data-id": id, "data-t": t, "aria-current": isOn(id) }, ic, h("span", { dir: "auto" }, t), extra || h("em", { hidden: true }));
const COLORS = ["#e6cd80", "#6fa8dc", "#7fbf8e", "#d98a8a", "#b79be0", "#e09a5f"], hue = (id) => COLORS[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const slide = h("i", { class: "slide" });
// The glass highlight follows the pointer, and rests on the page that is open
function place(el) { slide.classList.toggle("off", !el); if (el) { slide.style.transform = `translateY(${el.offsetTop}px)`; slide.style.height = el.offsetHeight + "px"; } }
const rest = () => place(els.links?.querySelector("[aria-current]"));
function mark() { els.links.querySelectorAll("a").forEach((a) => (isOn(a.dataset.id) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"))); rest(); }
function wide(on) { root.classList.toggle("wide", on); if (!narrow()) store.set("wide", on); els.tog.setAttribute("aria-label", on ? "Close the panel" : "Open the panel"); els.tog.setAttribute("aria-expanded", String(on)); tipOff(); if (!calm() && !narrow()) els.main.animate([{ transform: `translateX(${on ? -180 : 180}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" }); }
function drawNav() {
  const L = (all) => boards.filter((b) => b.config?.kind === "board" && !!b.shared === all).sort((a, b) => a.name.localeCompare(b.name)).map((b) => link("board-" + b.id, h("i", { class: "ball", style: { background: hue(b.id) } }, [...b.name][0]?.toUpperCase()), b.name, h("em", { class: "go" }, icon("right"))));
  const team = L(true), find = h("input", { type: "search", id: "find", placeholder: "Search", "aria-label": "Search pages and cards", oninput: (e) => search(e.target.value.trim().toLowerCase()) }), over = (e) => { const el = e.target.closest?.("a,button"); if (el && els.links.contains(el)) { place(el); say(el); } };
  els.links = h("nav", { "aria-label": "Pages", onpointerover: over, onpointerleave: () => { rest(); tipOff(); } }, slide, h("h3", {}, "Menu"), PAGES.map((p) => link(p.id, icon(p.icon), p.name)), h("hr"), h("button", { type: "button", "data-t": "Settings", onclick: (e) => { e.stopPropagation(); settingsMenu(e.currentTarget); } }, icon("gear"), h("span", {}, "Settings")), h("h3", {}, "Boards"), team, L(false), h("button", { type: "button", "data-t": "New board", onclick: () => saveAs(true) }, icon("plus"), h("span", {}, "New board")));
  const dark = document.documentElement.dataset.theme !== "light", leave = h("button", { type: "button", class: "ib leave", "aria-label": "Sign out", title: "Sign out", onclick: async () => { await api.signOut(); api.clearReports(); signInPage(); } }, icon("out"));
  els.tog = h("button", { type: "button", class: "tog", onclick: () => wide(!root.classList.contains("wide")) }, icon("right"));
  els.nav.replaceChildren(els.tog, h("div", { class: "brand" }, h("img", { src: "logo.svg", alt: "Fast Fit", width: 368, height: 103 })), h("label", { class: "find", "data-t": "Search", onpointerenter: (e) => say(e.currentTarget), onpointerleave: tipOff, onclick: () => { if (!root.classList.contains("wide")) { wide(true); find.focus(); } } }, icon("search"), find), h("div", { class: "roll" }, els.links),
    h("div", { class: "low" }, h("div", { class: "mode" }, pills(dark ? "dark" : "light", { light: "Light", dark: "Dark" }, theme, "Light or dark"), h("button", { type: "button", class: "ib", "aria-label": "Light or dark", "data-t": "Light or dark", onpointerenter: (e) => say(e.currentTarget), onpointerleave: tipOff, onclick: () => { theme(document.documentElement.dataset.theme === "light" ? "dark" : "light"); drawNav(); } }, icon(dark ? "sun" : "moon"))), h("div", { class: "who" }, h("i", { class: "face" }, ([...(me.name || me.email || "?")][0] || "?").toUpperCase()), h("div", {}, h("b", { dir: "auto" }, me.name || "You"), h("span", {}, me.email)), leave)));
  wideLabel(); requestAnimationFrame(rest); badges();
}
const wideLabel = () => { const on = root.classList.contains("wide"); els.tog.setAttribute("aria-label", on ? "Close the panel" : "Open the panel"); els.tog.setAttribute("aria-expanded", String(on)); };
function search(q) {
  els.links.parentElement.querySelector(".found")?.remove(); els.links.hidden = !!q; if (!q) return rest();
  const hits = [...PAGES.filter((p) => p.name.toLowerCase().includes(q)).map((p) => ({ id: p.id, ic: p.icon, t: p.name })), ...boards.filter((b) => b.config?.kind === "board" && b.name.toLowerCase().includes(q)).map((b) => ({ id: "board-" + b.id, ic: "board", t: b.name })), ...PAGES.flatMap((p) => safeCards(p.cards).map((c) => ({ id: p.id, ic: p.icon, t: titleOf(c), sub: p.name, type: c.type, n: titleOf(c) }))).filter((x) => x.t.toLowerCase().includes(q))].slice(0, 12);
  els.links.after(h("nav", { class: "found", "aria-label": "Search results" }, hits.length ? hits.map((x) => h("button", { type: "button", onclick: () => { location.hash = x.id; if (view.id !== x.id) show(); els.nav.querySelector("#find").value = ""; search(""); if (narrow()) wide(false); if (x.n) setTimeout(() => { const el = [...els.grid.children].find((e) => e.getAttribute("aria-label") === x.n); if (el) { el.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); el.classList.add("look"); setTimeout(() => el.classList.remove("look"), 2200); } }, 120); } }, icon(x.ic), h("span", {}, x.t, x.sub ? h("small", {}, x.sub) : null))) : h("p", {}, "Nothing found")));
}
// Small counts beside the menu: people on the website now, and forms that did not reach Zoho
async function badges() {
  const put = (id, n, cls, text) => { const e = els.links?.querySelector(`a[data-id=${id}] em`); if (e) { e.hidden = !n; e.className = cls; e.textContent = n > 99 ? "99+" : n; e.title = text; } };
  try { const [live, miss] = await Promise.all([api.report(query("live_pages")), api.report(query("zoho_missing"))]); put("landing", live.reduce((a, r) => a + r.people, 0), "live", "People on the website now"); put("zoho", miss.length, "", "Forms missing in Zoho"); } catch { /* the cards show the error */ }
}
function settingsMenu(at) { pop(at, item("target", "Goals", goalsDialog), item("gear", "Glass and glow", lookDialog), me.role === "admin" ? item("team", "Team access", teamDialog) : null, api.demo ? null : item("lock", "Change password", passwordDialog)); }
const LOOK = { glass: 50, glow: 60 };
function wear(l) { const r = document.documentElement.style; r.setProperty("--glass", l.glass / 100); r.setProperty("--glow", l.glow / 100); }
function lookDialog() {
  const was = { ...LOOK, ...store.get("look", {}) }, now = { ...was }, line = (k, t, a, b) => h("label", {}, t, h("input", { type: "range", id: "look-" + k, min: 0, max: 100, value: now[k], oninput: (e) => { now[k] = +e.target.value; wear(now); } }), h("small", { class: "ends" }, h("span", {}, a), h("span", {}, b))); let ok = false;
  dialog("Glass and glow", [line("glass", "Glass", "Darker cards", "Clearer cards"), line("glow", "Gold glow behind the page", "Black", "Warm gold")], "Keep this look", () => { ok = true; store.set("look", now); }, () => { if (!ok) wear(was); }).classList.add("clear");
}
function theme(t) { document.documentElement.dataset.theme = t; store.set("theme", t); }
function drawStamp() { els.stamp.textContent = "Numbers from " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }
function passwordDialog() { const a = h("input", { type: "password", id: "new-pass", autocomplete: "new-password", minLength: 10, required: true }); dialog("Change password", [h("label", {}, "New password, at least 10 characters", a)], "Save", async () => { await api.newPassword(a.value); toast("Password changed."); }); }
function secret(title, email, password) { dialog(title, [h("p", {}, "Send these to the person privately. The password is shown only once. They can change it after they sign in."), h("dl", { class: "facts one" }, h("div", {}, h("dt", {}, "Email"), h("dd", {}, email)), h("div", {}, h("dt", {}, "Password"), h("dd", {}, h("code", {}, password))))]); }
async function teamDialog() {
  const box = h("div", {}, h("p", { class: "wait" }, "Loading…")), email = h("input", { type: "email", id: "team-email", placeholder: "Email" }), name = h("input", { id: "team-name", placeholder: "Name", maxLength: 60 }), role = h("select", { id: "team-role", "aria-label": "Access" }, h("option", { value: "viewer" }, "Can view"), h("option", { value: "admin" }, "Admin"));
  const d = dialog("Team access", [h("p", {}, "Only these people can open the dashboard. Admins can also add people and change team boards."), box, h("h3", {}, "Add a person"), h("div", { class: "addp" }, name, email, role)], "Add person", async () => { if (!email.value.trim()) throw new Error("Write their email first."); const r = await api.call("team_add", { email: email.value.trim(), name: name.value.trim(), role: role.value }); secret("Person added", email.value.trim(), r.password); }); d.classList.add("wide");
  const load = async () => { try { const l = await api.call("team"); box.replaceChildren(h("ul", { class: "team" }, l.map((m) => { const self = m.user_id === me.id, set = async (x) => { try { const r = await api.call("team_change", { user_id: m.user_id, ...x }); if (r.password) secret("New password", m.email, r.password); await load(); } catch (e) { if (!lost(e)) toast(e.message); } }; return h("li", { class: m.active ? "" : "off" }, h("div", {}, h("b", {}, m.name || m.email), h("span", {}, m.name ? m.email : "", self ? " (you)" : "")), self ? h("span", { class: "tag full" }, "Admin") : [select("Access for " + m.email, m.role, { viewer: "Can view", admin: "Admin" }, (v) => set({ role: v })), h("button", { type: "button", class: "btn quiet", onclick: () => set({ new_password: true }) }, "New password"), h("button", { type: "button", class: "btn quiet", onclick: () => set({ active: !m.active }) }, m.active ? "Stop access" : "Give access")]); }))); } catch (e) { fail(box, e, load); } };
  load();
}

// ---- presenting
function startPresent() {
  present = { auto: null }; root.classList.add("present"); document.documentElement.requestFullscreen?.().catch(() => {});
  const list = () => [...PAGES.map((p) => p.id), ...boards.filter((b) => b.config?.kind === "board").map((b) => "board-" + b.id)], move = (d) => { const l = list(), i = l.indexOf(view.id); location.hash = l[(i + d + l.length) % l.length]; };
  const auto = h("button", { type: "button", class: "btn", onclick: () => { if (present.auto) { clearInterval(present.auto); present.auto = null; auto.textContent = "Change page every 20 seconds"; } else { present.auto = setInterval(() => move(1), 20000); auto.textContent = "Stop changing pages"; } } }, "Change page every 20 seconds");
  const bar = h("div", { class: "pbar" }, h("button", { type: "button", class: "ib", "aria-label": "Page before", onclick: () => move(-1) }, icon("left")), h("button", { type: "button", class: "ib", "aria-label": "Next page", onclick: () => move(1) }, icon("right")), auto, h("button", { type: "button", class: "btn main", onclick: stopPresent }, "Stop presenting"));
  present.bar = bar; present.move = move; document.body.append(bar);
}
function stopPresent() { if (!present) return; clearInterval(present.auto); present.bar.remove(); present = null; root.classList.remove("present"); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
addEventListener("keydown", (e) => { if (e.target.closest?.("input,textarea,select,dialog")) return; if (present && ["ArrowRight", "PageDown"].includes(e.key)) present.move(1); if (present && ["ArrowLeft", "PageUp"].includes(e.key)) present.move(-1); if (present && e.key === "Escape") stopPresent(); if (edit && (e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); } });
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && present) stopPresent(); });

function show() {
  if (!me) return;
  const id = location.hash.slice(1), b = (id.startsWith("board-") && boards.find((x) => "board-" + x.id === id && x.config?.kind === "board")) || null, page = b ? null : PAGES.find((p) => p.id === id) || PAGES[0];
  if (edit) { if (view && view.id === (b ? id : page.id)) return; if (snap() !== edit.was) toast("Your changes on the last page were not saved."); edit = null; root.classList.remove("edit"); }
  view = b ? { id, board: b, name: b.name } : { id: page.id, page, name: page.name };
  if (b?.config.filters) { const o = b.config.filters; f = { ...F0, ...Object.fromEntries(Object.keys(F0).filter((k) => k in o).map((k) => [k, o[k]])) }; drawFilters(); }
  cards = safeCards(structuredClone(b ? b.config.cards : saved("page", page.id)?.config.cards || page.cards));
  const same = els.links?.querySelector(`a[data-id="${view.id}"]`); fresh = !calm();
  els.hello.textContent = "Welcome back" + (me.name && me.name !== "You" ? ", " + me.name : ""); els.sub.textContent = view.page?.sub || (b.shared ? "Team board" : "My board");
  els.title.textContent = view.name; document.title = view.name + " · Website results"; els.main.scrollTop = 0; same ? mark() : drawNav(); if (narrow() && root.classList.contains("wide")) wide(false); drawBar(); drawStamp(); paint();
}
// Scrolling takes the title away and leaves only the filters: --up is how far the header may slide out
const under = () => els.main.classList.toggle("under", els.main.scrollTop > 0 && els.grid.getBoundingClientRect().top < els.top.getBoundingClientRect().bottom - 2);
const lift = new ResizeObserver(() => { els.top.style.setProperty("--up", Math.max(0, els.filters.offsetTop) + "px"); under(); });
function build() {
  els = { nav: h("aside"), main: h("main", { id: "main", onscroll: under }), top: h("header", { class: "top" }), title: h("h1", { dir: "auto" }), hello: h("p", { class: "hello" }), sub: h("p", { class: "sub", dir: "auto" }), stamp: h("small", { class: "stamp" }), filters: h("div", { class: "filters" }), bar: h("div", { class: "actions" }), grid: h("div", { id: "grid" }) };
  els.top.append(h("div", { class: "tl" }, h("div", { class: "names" }, els.hello, els.title, els.sub), els.bar), els.filters); lift.disconnect(); lift.observe(els.top); lift.observe(els.bar);
  els.main.append(api.demo ? h("p", { class: "sample" }, h("b", {}, "Sample numbers."), " Made up to show the design. The real Fast Fit numbers are not connected yet.") : "", els.top, els.grid, els.stamp);
  root.replaceChildren(els.nav, h("div", { class: "shade", onclick: () => wide(false) }), els.main); drawFilters();
}
function signInPage(note) {
  me = null; view = null; stopPresent(); edit = null; root.className = ""; tipOff(); document.title = "Sign in · Website results";
  loginPage(root, { note, sample: api.demo ? api.SAMPLE : null, enter: async (email, pass, stay) => { await api.signIn(email, pass, stay); try { return await first(); } catch (e) { if (e.status === 403) await api.signOut(); throw e; } }, done: (r) => open(r) });
}
function open(r) { me = r.me; boards = r.boards; root.className = store.get("wide", false) && !narrow() ? "wide" : ""; build(); show(); if (!calm()) els.nav.animate([{ transform: "translateX(-90px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 600, easing: "cubic-bezier(.22,1,.36,1)" }); }
// Who is signed in and their boards, then the day the first visit was recorded (the page still works without that day)
async function first() {
  const r = await api.call("start");
  if (!api.demo) began = (await api.report({ report: "status", days: 1, end: today(), lang: "all", channel: "all", extra: "" }).catch(() => []))[0]?.first_visit_at?.slice(0, 10) || null;
  return r;
}
async function start() {
  try { open(await first()); }
  catch (e) { if (e instanceof api.SignIn) return signInPage(); if (e.status === 403) { await api.signOut(); return signInPage(e.message); } root.replaceChildren(h("div", { class: "boot" }, h("p", {}, e.message), h("button", { type: "button", class: "btn", onclick: start }, "Try again"))); }
}
document.documentElement.dataset.theme = store.get("theme", "dark"); wear({ ...LOOK, ...store.get("look", {}) });
addEventListener("hashchange", show); let small = narrow(); addEventListener("resize", () => { if (!me) return; if (narrow() && !small && root.classList.contains("wide")) wide(false); small = narrow(); rest(); });
// Live cards ask again every 30 seconds, everything else every 10 minutes
setInterval(() => { if (me && !edit && !document.hidden) { const l = cards.filter((c) => CARDS[c.type].live); api.forget(query("live_pages")); l.forEach((c) => needs(c).forEach(([r, x]) => api.forget(query(r, x)))); l.forEach(loadCard); badges(); } }, 3e4);
setInterval(() => { if (me && !edit && !document.hidden && !document.querySelector("dialog")) { api.clearReports(); refresh(); } }, 6e5);
// With real numbers, never run inside another website's frame: someone could hide our page under theirs
if (framed && !api.demo) root.replaceChildren(h("p", { class: "boot" }, "Please open the dashboard in its own tab."));
else api.signedIn() ? start() : signInPage();
