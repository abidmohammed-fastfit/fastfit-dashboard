// Small helpers. Text always goes in as text, never as markup.
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") for (const [a, b] of Object.entries(v)) a.startsWith("--") ? e.style.setProperty(a, b) : (e.style[a] = b);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && !k.includes("-") && k !== "list") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return e;
}
export function s(tag, props, ...kids) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null && v !== false) e.setAttribute(k, v);
  e.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return e;
}
const ICONS = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z", page: "M6 2h9l4 4v16H6zM14 2v5h5M9 12h7M9 16h7", tap: "M9 11V5a2 2 0 0 1 4 0v5l5 1.5a2 2 0 0 1 1.4 2.3L18.500 19a3 3 0 0 1-3 2.500h-3a4 4 0 0 1-3-1.400L5 15.500a1.800 1.800 0 0 1 2.700-2.400L9 14.300z",
  gift: "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7s-5 0-5-2.500S11 3 12 7zM12 7s5 0 5-2.500S13 3 12 7z", people: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 3-5.500 6.500-5.500s6.500 2 6.500 5.500M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.800c2.200.7 3.500 2.500 3.500 5.200",
  source: "M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 10V4M12 14v6M10.300 11L5 8M13.700 13l5.300 3M10.300 13L5 16M13.700 11L19 8", check: "M4 12.500l5 5L20 6.500", board: "M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z", plus: "M12 4v16M4 12h16",
  edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", play: "M3 4h18v12H3zM12 16v5M8 21h8M10 7.500l5 2.500-5 2.500z", close: "M5 5l14 14M19 5L5 19", more: "M5 12h.01M12 12h.01M19 12h.01", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", moon: "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5", out: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4", team: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6 8-6s8 2 8 6", down: "M12 4v11M7 11l5 5 5-5M4 20h16", target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01", undo: "M4 9h10a6 6 0 0 1 0 12H8M4 9l5-5M4 9l5 5", menu: "M4 6h16M4 12h16M4 18h16",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L21 21", growth: "M3 17l6-6 4 4 8-9M15 6h6v6", gear: "M4 7h9M17 7h3M4 17h3M11 17h9M13 4.500v5M17 4.500v5M7 14.500v5M11 14.500v5", eye: "M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z", lock: "M6 11h12v10H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11", money: "M3 6h18v12H3zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6 9.500v.01M18 14.500v.01",
};
export const icon = (n) => s("svg", { viewBox: "0 0 24 24", class: "ic", "aria-hidden": "true" }, s("path", { d: ICONS[n] || "" }));

const nf = new Intl.NumberFormat("en-US"), nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const num = (v) => (v == null ? "–" : nf.format(Math.round(v)));
export const num1 = (v) => (v == null ? "–" : nf1.format(v));
export const short = (v) => (Math.abs(v) >= 1e6 ? nf1.format(v / 1e6) + "M" : Math.abs(v) >= 1e4 ? nf1.format(v / 1e3) + "K" : nf1.format(v));
export const mins = (v) => (v == null ? "–" : v < 60 ? Math.round(v) + " s" : Math.floor(v / 60) + " min" + (Math.round(v % 60) ? " " + Math.round(v % 60) + " s" : ""));
const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "), DAYS = "Sun Mon Tue Wed Thu Fri Sat".split(" ");
// Times arrive as Riyadh time and are shown exactly as written.
export const dayText = (iso) => (iso ? +iso.slice(8, 10) + " " + MON[+iso.slice(5, 7) - 1] : "–");
export const timeText = (iso) => (iso ? dayText(iso) + ", " + iso.slice(11, 16) : "–");
export const weekday = (iso) => DAYS[new Date(iso.slice(0, 10) + "T00:00:00Z").getUTCDay()];
export const shift = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const between = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
export const today = () => new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10); // Riyadh
export const rate = (a, b) => (b ? (100 * a) / b : 0);

const CH = { snap: "Snapchat", snapchat: "Snapchat", meta: "Instagram / Facebook", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", google_ads: "Google Ads", organic_search: "Google search", organic: "Google search", organic_social: "Social media, not ads", whatsapp: "WhatsApp", direct: "Direct", referral: "Other websites", email: "Email", sms: "SMS", not_set: "Not set", unknown: "Unknown", other: "Other", youtube: "YouTube", linkedin: "LinkedIn", twitter: "X", x: "X", ai_assistant: "AI assistants" };
export const words = (v) => { const t = String(v || "").replace(/_/g, " "); return t ? t[0].toUpperCase() + t.slice(1) : "–"; };
export const chan = (c) => (c ? CH[c] || words(c) : "–");
export const CHANNELS = ["snap", "meta", "x", "tiktok", "google_ads", "organic_search", "organic_social", "whatsapp", "referral", "direct", "unknown"];
// What each recorded step means, in plain words
export const STEP = { session_start: "Came to the website", page_view: "Opened a page", cta_click: "Pressed", offer_view: "Saw the offer", offer_click: "Pressed the offer", offer_reveal: "Opened the offer", whatsapp_click: "Pressed WhatsApp", phone_click: "Pressed the phone number", chat_open: "Opened the chat", popup_view: "Saw the popup", popup_cta_click: "Pressed the popup", popup_close: "Closed the popup", popup_remind_later: "Chose remind me later", popup_reshown: "Saw the popup again", popup_terms_click: "Read the popup's terms", form_start: "Started a form", form_error: "Got an error in a form", form_submit: "Sent a form", lead_created: "Became a lead", calendar_view: "Opened the booking calendar", payment_success: "Paid online", payment_failed: "Payment failed", registration_complete: "Finished the registration", zoho_lead_created: "Became a lead in Zoho", intro_paid: "Paid for an intro", member_paid: "Became a member" };
export const ago = (s) => (s < 60 ? s + " s ago" : Math.floor(s / 60) + " min ago");
const LANG = { ar: "Arabic", en: "English" };
export const lang = (c) => LANG[c] || words(c);
export const country = (c) => { try { return /^[A-Z]{2}$/.test(c) ? new Intl.DisplayNames(["en"], { type: "region" }).of(c) : words(c); } catch { return words(c); } };
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("ffd:" + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem("ffd:" + k) : localStorage.setItem("ffd:" + k, JSON.stringify(v)); } catch { /* private window */ } },
};
// For this browser tab only
export const tab = {
  get(k) { try { return JSON.parse(sessionStorage.getItem("ffd:" + k)); } catch { return null; } },
  set(k, v) { try { v == null ? sessionStorage.removeItem("ffd:" + k) : sessionStorage.setItem("ffd:" + k, JSON.stringify(v)); } catch { /* private window */ } },
};
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// The glossy switch. The gold piece slides: its front edge runs ahead and its back edge catches up.
let slid = null;
export function pills(now, opts, set, label) {
  const key = Object.keys(opts).join(), box = h("div", { class: "seg", role: "group", "aria-label": label }, Object.entries(opts).map(([k, t]) => h("button", { type: "button", "aria-pressed": String(k === String(now)), onclick: (e) => { const b = box.querySelector("[aria-pressed=true]"), at = b || e.currentTarget; slid = { key, x: at.offsetLeft, w: at.offsetWidth, t: Date.now() }; box.querySelectorAll("button").forEach((q) => q.setAttribute("aria-pressed", String(q === e.currentTarget))); slide(box); set(k); } }, t)));
  if (slid?.key === key && Date.now() - slid.t < 500) requestAnimationFrame(() => slide(box));
  return box;
}
function slide(box) {
  const b = box.querySelector("[aria-pressed=true]"); if (!b || !slid || calm()) return;
  const l = slid.x - b.offsetLeft, r = b.offsetLeft + b.offsetWidth - slid.x - slid.w, past = Date.now() - slid.t, run = (side, from, lead) => { const a = b.animate([{ [side]: from + "px" }, { [side]: "0px" }], { pseudoElement: "::before", duration: lead ? 360 : 550, easing: lead ? "cubic-bezier(.22,1,.36,1)" : "cubic-bezier(.65,0,.35,1)" }); a.currentTime = Math.min(past, 550); };
  if (l || r) { run("left", l, l > 0); run("right", r, l < 0); }
}
export const uuid = () => crypto.randomUUID();
