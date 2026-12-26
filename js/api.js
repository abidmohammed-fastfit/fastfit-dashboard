// Talks to the server, or to the sample numbers while config.js is empty. Holds the sign-in.
import cfg from "./config.js";
import { store, tab, uuid } from "./util.js";
export const demo = !cfg.supabaseUrl;
let ses = demo ? null : store.get("session", null) || tab.get("session"), stay = !tab.get("session"), turn = null;
// "Keep me signed in" decides if the sign-in outlives this browser tab
const put = (v) => { store.set("session", stay ? v : null); tab.set("session", stay ? null : v); };
export class SignIn extends Error {}

async function auth(path, body, token, method = "POST") {
  const r = await fetch(cfg.supabaseUrl + "/auth/v1/" + path, { method, headers: { apikey: cfg.publishableKey, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body ?? {}) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(b.msg || b.error_description || b.message || "Sign-in did not work."), { status: r.status, code: b.error_code || b.error });
  return b;
}
const keep = (b) => { ses = { a: b.access_token, r: b.refresh_token, t: Date.now() + (b.expires_in - 60) * 1000 }; put(ses); };
export const SAMPLE = { email: "you@company.example", password: "fastfit" };
export const signedIn = () => (demo ? !!tab.get("in") : !!ses);
export async function signIn(email, password, remember = true) {
  if (demo) { await new Promise((r) => setTimeout(r, 500)); if (password !== SAMPLE.password) throw new Error("That email or password is not right."); tab.set("in", 1); return; }
  stay = remember;
  try { keep(await auth("token?grant_type=password", { email, password })); }
  catch (e) { throw new Error(e.status === 429 ? "Too many tries. Please wait a few minutes." : e.status === 400 ? "That email or password is not right." : "The sign-in service can't be reached. Please try again."); }
}
export async function signOut() { const a = ses?.a; ses = null; put(null); tab.set("in", null); if (a) await auth("logout?scope=local", {}, a).catch(() => {}); }
export async function newPassword(password) { await auth("user", { password }, await token(), "PUT"); }
async function token() {
  if (!ses) throw new SignIn();
  if (Date.now() < ses.t) return ses.a;
  turn ||= auth("token?grant_type=refresh_token", { refresh_token: ses.r }).then(keep).finally(() => { turn = null; });
  try { await turn; } catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { ses = null; put(null); throw new SignIn(); } throw new Error("The server can't be reached. Please try again."); }
  return ses.a;
}
export async function call(action, body = {}) {
  if (demo) return demoCall(action, body);
  const t = await token();
  let r;
  try { r = await fetch(cfg.supabaseUrl + "/functions/v1/dashboard", { method: "POST", headers: { Authorization: "Bearer " + t, apikey: cfg.publishableKey, "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) }); }
  catch { throw new Error("The server can't be reached. Check your internet and try again."); }
  const b = await r.json().catch(() => ({}));
  if (r.status === 401) { ses = null; put(null); throw new SignIn(); }
  if (!r.ok) throw Object.assign(new Error(b.error || "Something went wrong. Please try again."), { status: r.status });
  return b;
}
const SEED = [{ id: "sample-goals", owner_id: "demo", name: "Goals", shared: true, config: { kind: "goals", goals: { leads: 150, intros: 60, members: 20, revenue: 60000, lead_rate: 8 } } }, { id: "sample-weekly", owner_id: "demo", name: "Weekly meeting", shared: true, config: { kind: "board", cards: [{ type: "story" }, { type: "goals", w: 5, h: 9 }, { type: "flow", w: 7, h: 9 }, { type: "pipeline" }] } }];
async function demoCall(action, body) {
  const boards = store.get("boards", null) || SEED, team = store.get("team", null) || [{ user_id: "demo", email: "you@company.example", name: "You", role: "admin", active: true }, { user_id: "demo2", email: "teammate@company.example", name: "Sample teammate", role: "viewer", active: true }];
  if (action === "start") return { me: { id: "demo", name: "You", email: "you@company.example", role: "admin" }, boards };
  if (action === "reports") return (await import("./demo.js")).demoReports(body.list);
  if (action === "board_save") { store.set("boards", [...boards.filter((b) => b.id !== body.board.id), { owner_id: "demo", ...body.board }]); return { ok: true }; }
  if (action === "board_delete") { store.set("boards", boards.filter((b) => b.id !== body.id)); return { ok: true }; }
  if (action === "team") return team;
  if (action === "team_add") { store.set("team", [...team, { user_id: uuid(), email: body.email, name: body.name, role: body.role, active: true }]); return { password: "sample-only" }; }
  if (action === "team_change") { store.set("team", team.map((m) => (m.user_id === body.user_id ? { ...m, ...(body.role ? { role: body.role } : {}), ...(typeof body.active === "boolean" ? { active: body.active } : {}) } : m))); return body.new_password ? { password: "sample-only" } : { ok: true }; }
}

// Reports: asked for in groups of 12, top of the page first, so a slow report far down holds up nothing above it. And remembered for five minutes
const cache = new Map(); let wait = null;
export const clearReports = () => cache.clear();
export const forget = (q) => cache.delete(JSON.stringify(q));
export function report(q) {
  const key = JSON.stringify(q), hit = cache.get(key);
  if (hit && Date.now() - hit.t < 3e5) return hit.p;
  let done, fail; const p = new Promise((a, b) => { done = a; fail = b; });
  cache.set(key, { t: Date.now(), p }); p.catch(() => cache.delete(key));
  (wait ||= []).push({ q, done, fail });
  if (wait.length === 1) setTimeout(async () => {
    const all = wait; wait = null;
    for (let i = 0; i < all.length; i += 12) {
      const part = all.slice(i, i + 12);
      call("reports", { list: part.map((x) => x.q) }).then((r) => part.forEach((x, j) => (r[j]?.rows ? x.done(r[j].rows) : x.fail(new Error(r[j]?.error || "Did not load.")))), (e) => part.forEach((x) => x.fail(e)));
    }
  }, 0);
  return p;
}
