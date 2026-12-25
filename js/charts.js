// Charts, drawn to fit the card they sit in.
import { h, s, num, short, dayText, weekday, today } from "./util.js";

export const empty = (el, t = "Nothing in these dates.") => el.replaceChildren(h("p", { class: "empty" }, t));
let tip;
export function tipAt(e, ...lines) {
  tip ||= document.body.appendChild(h("div", { class: "tip", role: "status" }));
  tip.replaceChildren(...lines.filter(Boolean).map((l, i) => h(i ? "span" : "b", {}, l))); tip.classList.add("on");
  const w = tip.offsetWidth, t = tip.offsetHeight, x = Math.min(innerWidth - w - 8, Math.max(8, e.clientX - w / 2)), y = e.clientY - t - 16;
  tip.style.transform = `translate(${x}px,${y < 8 ? e.clientY + 20 : y}px)`;
}
export function tipBeside(x, y, text) { tipAt({ clientX: 0, clientY: 0 }, text); tip.style.transform = `translate(${x}px,${y - tip.offsetHeight / 2}px)`; }
export const tipOff = () => tip?.classList.remove("on");
const nice = (max, n = 4) => { const r = Math.max(max, 1) / n, p = 10 ** Math.floor(Math.log10(r)), st = Math.max(1, [1, 2, 2.5, 5, 10].find((m) => m * p >= r) * p), step = st < 10 ? Math.ceil(st) : st, out = []; for (let v = 0; v <= max + step * 0.999; v += step) out.push(v); return out.length > 1 ? out : [0, step]; };

function dayAxis(svg, rows, x, H, W, tick = dayText) {
  const gap = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(W / 78))));
  rows.forEach((r, i) => { if (i % gap === 0 && x(i) < W - 18) svg.append(s("text", { x: x(i), y: H - 4, "text-anchor": i ? "middle" : "start" }, tick(r.day))); });
}
function frame(el, label, max, m) {
  const W = Math.max(200, el.clientWidth), H = Math.max(110, el.clientHeight), svg = s("svg", { width: W, height: H, role: "img", "aria-label": label }), t = nice(max), top = t.at(-1), y = (v) => H - m.b - ((H - m.b - m.t) * v) / top;
  for (const v of t) svg.append(s("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: v ? "grid" : "axis" }), s("text", { x: m.l - 8, y: y(v) + 4, "text-anchor": "end" }, short(v)));
  el.replaceChildren(svg);
  return { W, H, svg, y };
}
export function trend(el, rows, { key, name, fmt = num, compare = true, other = "in the period before", tick, when }) {
  if (!rows.length) return empty(el);
  const m = { t: 10, r: 8, b: 24, l: 42 }, prev = "prev_" + key, max = Math.max(...rows.map((r) => Math.max(r[key], compare ? r[prev] || 0 : 0))), { W, H, svg, y } = frame(el, name + " each day", max, m);
  const x = (i) => m.l + ((W - m.l - m.r) * i) / Math.max(1, rows.length - 1), line = (k) => rows.map((r, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(r[k] || 0).toFixed(1)).join("");
  dayAxis(svg, rows, x, H, W, tick);
  svg.append(s("path", { d: line(key) + `L${x(rows.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`, class: "area" }));
  if (compare) svg.append(s("path", { d: line(prev), class: "line prev" }));
  svg.append(s("path", { d: line(key), class: "line" }));
  if (rows.length === 1) svg.append(s("circle", { cx: x(0), cy: y(rows[0][key]), r: 5, class: "dot" }));
  const mark = s("g", { class: "cross" }, s("line", { y1: m.t, y2: H - m.b }), s("circle", { r: 5, class: "dot" })); svg.append(mark);
  const show = (e) => { const i = Math.max(0, Math.min(rows.length - 1, Math.round(((e.clientX - svg.getBoundingClientRect().left - m.l) / (W - m.l - m.r)) * (rows.length - 1)))), r = rows[i]; mark.classList.add("on"); mark.children[0].setAttribute("x1", x(i)); mark.children[0].setAttribute("x2", x(i)); mark.children[1].setAttribute("cx", x(i)); mark.children[1].setAttribute("cy", y(r[key])); tipAt(e, fmt(r[key]) + " " + name.toLowerCase(), when ? when(r.day) : weekday(r.day) + ", " + dayText(r.day) + (r.day === today() ? ", today so far" : ""), compare && fmt(r[prev]) + " " + other); };
  svg.addEventListener("pointermove", show); svg.addEventListener("pointerdown", show); svg.addEventListener("pointerleave", () => { mark.classList.remove("on"); tipOff(); });
}
export function columns(el, rows, { series, label, tick, when, wide = 28 }) {
  if (!rows.length) return empty(el);
  const m = { t: 10, r: 8, b: 24, l: 40 }, key = series.length > 1 && h("div", { class: "key" }, series.map((q) => h("span", {}, h("i", { class: q.cls }), q.name))), box = h("div", { class: "fill" });
  el.replaceChildren(key || "", box);
  const { W, H, svg, y } = frame(box, label, Math.max(...rows.map((r) => series.reduce((a, q) => a + r[q.key], 0))), m), st = (W - m.l - m.r) / rows.length, bw = Math.min(wide, Math.max(2, st - 2)), x = (i) => m.l + st * (i + 0.5);
  dayAxis(svg, rows, x, H, W, tick);
  rows.forEach((r, i) => {
    let a = 0; const g = s("g", { class: "col" }, s("rect", { x: m.l + st * i, y: m.t, width: st, height: H - m.t - m.b, class: "hit" }));
    for (const q of series) if (r[q.key]) { const y1 = y(a + r[q.key]), hh = y(a) - y1 - (a ? 2 : 0); g.append(s("rect", { x: x(i) - bw / 2, y: y1, width: bw, height: Math.max(1, hh), rx: Math.min(6, bw / 3), class: q.cls })); a += r[q.key]; }
    g.addEventListener("pointermove", (e) => tipAt(e, when ? when(r.day) : weekday(r.day) + ", " + dayText(r.day), ...series.map((q) => num(r[q.key]) + " " + q.name.toLowerCase()))); g.addEventListener("pointerleave", tipOff); svg.append(g);
  });
}
// One share as a ring
export function ring(el, v, big, text) {
  const p = Math.max(0, Math.min(100, v || 0)), a = { cx: 60, cy: 60, r: 50, pathLength: 100 };
  el.replaceChildren(h("div", { class: "ringbox" }, h("div", { class: "ring" }, s("svg", { viewBox: "0 0 120 120", "aria-hidden": "true" }, s("circle", { ...a, class: "r0" }), p ? s("circle", { ...a, class: "r1", "stroke-dasharray": `${p} 100`, transform: "rotate(-90 60 60)" }) : null), h("p", { class: "kv" }, big)), h("p", {}, text)));
}
export function bars(el, rows, { name, value, note, fmt = num, pick, picked, hint, limit = 12, max }) {
  rows = rows.filter((r) => value(r) != null).slice(0, limit); if (!rows.length) return empty(el);
  const top = max || Math.max(...rows.map(value)) || 1;
  el.replaceChildren(h("div", { class: "bars" }, rows.map((r, i) => h(pick ? "button" : "div", { class: "bar" + (picked?.(r) ? " on" : ""), title: pick ? hint : null, type: pick ? "button" : null, onclick: pick && (() => pick(r)) },
    h("span", { class: "bn", dir: "auto" }, name(r)), h("span", { class: "bv" }, h("b", {}, fmt(value(r))), note ? h("small", {}, note(r, i)) : null), h("span", { class: "bt" }, h("i", { style: { width: Math.max(value(r) ? 0.6 : 0, (100 * value(r)) / top) + "%" } }))))));
}
export function heat(el, rows) {
  if (!rows.length) return empty(el);
  const at = new Map(rows.map((r) => [r.weekday + "|" + r.hour, r.visits])), max = Math.max(...at.values()), D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], hr = (x) => (x % 12 || 12) + (x < 12 ? " am" : " pm");
  const g = h("div", { class: "heat", role: "img", "aria-label": "Visits by weekday and hour" }, h("span"), Array.from({ length: 24 }, (_, i) => h("span", { class: "hh" }, i % 6 ? "" : hr(i))));
  D.forEach((d, w) => { g.append(h("span", { class: "hd" }, d)); for (let i = 0; i < 24; i++) { const v = at.get(w + 1 + "|" + i) || 0, c = h("i", { style: { "--v": Math.round((100 * v) / max) + "%" } }); c.addEventListener("pointermove", (e) => tipAt(e, num(v) + " visits", d + ", " + hr(i) + " to " + hr((i + 1) % 24))); g.append(c); } });
  g.addEventListener("pointerleave", tipOff);
  el.replaceChildren(g, h("div", { class: "scale" }, "Quiet", h("i"), "Busy, up to " + num(max) + " visits in an hour"));
}
export function scatter(el, rows, { x: fx, y: fy, name, xName, yName, pick }) {
  rows = rows.filter((r) => fx(r) > 0); if (!rows.length) return empty(el);
  const m = { t: 24, r: 20, b: 40, l: 40 }, mx = Math.max(...rows.map(fx)), { W, H, svg, y } = frame(el, xName + " and " + yName, Math.max(...rows.map(fy)) * 1.1, m), t = nice(mx, 4), x = (v) => m.l + ((W - m.l - m.r) * v) / (mx * 1.06);
  for (const v of t) if (v && x(v) < W - 10) svg.append(s("text", { x: x(v), y: H - 22, "text-anchor": "middle" }, short(v)));
  svg.append(s("text", { x: W - m.r, y: H - 4, "text-anchor": "end" }, xName + " →"), s("text", { x: 4, y: 12 }, "↑ " + yName));
  const used = [];
  [...rows].sort((a, b) => fy(b) * fx(b) - fy(a) * fx(a)).forEach((r) => {
    const cx = x(fx(r)), cy = y(fy(r)), g = s("g", { class: "pt", tabindex: 0, role: "button", "aria-label": name(r) }, s("circle", { cx, cy, r: 15, class: "hit" }), s("circle", { cx, cy, r: 6, class: "dot" })), t = name(r), w = t.length * 6.6, right = cx + 10 + w < W, bx = right ? cx + 11 : cx - 11 - w, box = [bx, cy - 9, bx + w, cy + 9];
    if (bx > m.l && !used.some((u) => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) { g.append(s("text", { x: right ? cx + 11 : cx - 11, y: cy + 4, "text-anchor": right ? "start" : "end", class: "lab" }, t)); used.push(box); }
    used.push([cx - 7, cy - 7, cx + 7, cy + 7]);
    g.addEventListener("pointermove", (e) => tipAt(e, t, num(fx(r)) + " " + xName.toLowerCase(), fy(r) + " " + yName.toLowerCase())); g.addEventListener("pointerleave", tipOff);
    if (pick) { g.addEventListener("click", () => { tipOff(); pick(r); }); g.addEventListener("keydown", (e) => { if (e.key === "Enter") pick(r); }); }
    svg.append(g);
  });
}
// A page drawn as a page: each band is a tenth of it, coloured by how many visits got that far
export function depth(el, rows) {
  const g = h("div", { class: "depth" }, h("span", {}), h("span", {}), h("small", {}, "All"), h("small", {}, "Phones"), h("small", {}, "Computers"));
  rows.slice(1).forEach((r) => { const p = r.reached_pct || 0; g.append(h("span", {}, r.depth === 100 ? "End" : r.depth + "%"), h("i", { title: num(r.reached) + " visits", style: { "--v": p + "%" } }), h("b", {}, num(p) + "%"), h("span", {}, r.phone_pct == null ? "–" : num(r.phone_pct) + "%"), h("span", {}, r.computer_pct == null ? "–" : num(r.computer_pct) + "%")); });
  el.replaceChildren(g);
}
export function spark(rows, key) {
  const n = rows.length, max = Math.max(...rows.map((r) => r[key]), 1); if (n < 2) return null;
  const d = rows.map((r, i) => (i ? "L" : "M") + ((100 * i) / (n - 1)).toFixed(1) + " " + (29 - (27 * r[key]) / max).toFixed(1)).join("");
  return s("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", class: "spark", "aria-hidden": "true" }, s("path", { d: d + "L100 30L0 30Z", class: "area" }), s("path", { d, class: "line", "vector-effect": "non-scaling-stroke" }));
}
// Table with sorting, search and a page of rows at a time
const kept = new Map();
export function table(el, cols, rows, { id, sort, search, pick, none, tools } = {}) {
  const st = kept.get(id) || { k: sort?.[0], d: sort?.[1] ?? -1, q: "", n: 60 }; if (id) kept.set(id, st);
  const body = h("tbody"), more = h("div", { class: "more" }), head = h("tr");
  const draw = () => {
    const c = cols.find((x) => x.k === st.k), t = st.q.toLowerCase();
    let r = t ? rows.filter((x) => cols.some((y) => String(y.f ? y.f(x[y.k], x) : x[y.k] ?? "").toLowerCase().includes(t))) : [...rows];
    if (c) r.sort((a, b) => { const x = a[c.k], y = b[c.k]; return x == null ? 1 : y == null ? -1 : (x < y ? -1 : x > y ? 1 : 0) * st.d; });
    const top = Object.fromEntries(cols.filter((x) => x.bar).map((x) => [x.k, Math.max(...rows.map((y) => y[x.k] || 0), 1)]));
    head.replaceChildren(...cols.map((x) => h("th", { class: x.n ? "n" : "", "aria-sort": st.k === x.k ? (st.d > 0 ? "ascending" : "descending") : null, title: x.help }, h("button", { type: "button", onclick: () => { st.d = st.k === x.k ? -st.d : x.n ? -1 : 1; st.k = x.k; draw(); } }, x.t))));
    body.replaceChildren(...(r.length ? r.slice(0, st.n).map((x) => h("tr", {}, cols.map((y, i) => { const v = y.f ? y.f(x[y.k], x) : x[y.k] ?? "–", b = y.bar && h("i", { class: "cell", style: { width: (100 * (x[y.k] || 0)) / top[y.k] + "%" } }); return h("td", { class: (y.n ? "n" : "") + (y.w ? " w" : ""), dir: y.n ? null : "auto" }, i === 0 && pick ? h("button", { type: "button", class: "link", onclick: () => pick(x) }, v) : y.go && x[y.k] ? h("button", { type: "button", class: "peek", title: "Show these leads", onclick: () => y.go(x) }, v) : v, b); }))) : [h("tr", {}, h("td", { colSpan: cols.length, class: "empty" }, none || (st.q ? "Nothing matches your search." : "Nothing in these dates.")))]));
    more.replaceChildren(...(r.length > st.n ? [h("button", { type: "button", class: "btn quiet", onclick: () => { st.n += 120; draw(); } }, `Show more (${num(r.length - st.n)} left)`)] : []));
  };
  draw();
  const bar = search || tools ? h("div", { class: "tools" }, tools, search && h("input", { type: "search", placeholder: search, "aria-label": search, value: st.q, oninput: (e) => { st.q = e.target.value; draw(); } })) : null;
  el.replaceChildren(...[bar, h("div", { class: "scroll", tabIndex: 0 }, h("table", {}, h("thead", {}, head), body), more)].filter(Boolean));
}
