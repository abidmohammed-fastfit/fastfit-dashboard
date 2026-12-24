// The sign-in page: the Fast Fit logo in gold on black, with a glass card in front of it.
import { h, icon, calm } from "./util.js";

export function loginPage(root, { note, sample, enter, done }) {
  const sky = h("canvas", { "aria-hidden": "true" }), email = h("input", { type: "email", id: "email", autocomplete: "username", required: true, value: sample?.email || "" }), pass = h("input", { type: "password", id: "password", autocomplete: "current-password", required: true, value: sample?.password || "" });
  const eye = h("button", { type: "button", class: "ib eye", "aria-label": "Show the password", "aria-pressed": "false", onclick: () => { const on = pass.type === "password"; pass.type = on ? "text" : "password"; eye.setAttribute("aria-pressed", String(on)); } }, icon("eye"));
  const stay = h("input", { type: "checkbox", id: "stay", checked: true }), err = h("p", { class: "err", role: "alert" }, note || ""), go = h("button", { class: "btn main" }, h("span", {}, "Sign in"));
  const card = h("form", { class: "gate", onsubmit: async (e) => {
    e.preventDefault(); if (go.disabled) return; go.disabled = true; go.classList.add("wait"); err.textContent = "";
    try { const r = await enter(email.value.trim(), pass.value, stay.checked); await leave(r.me?.name); dust.stop(); done(r); }
    catch (x) { err.textContent = x.message; go.disabled = false; go.classList.remove("wait"); page.classList.remove("wrong"); void page.offsetWidth; page.classList.add("wrong"); pass.select(); }
  } },
    h("img", { class: "mark", src: "icon.svg", alt: "", width: 44, height: 44 }), h("h1", {}, "Welcome back"), h("p", {}, "Sign in to see how the website is doing."),
    h("label", {}, "Email", email), h("label", {}, "Password", h("span", { class: "with" }, pass, eye)),
    h("div", { class: "row" }, h("label", { class: "check" }, stay, "Keep me signed in"), h("button", { type: "button", class: "text", onclick: () => { err.textContent = "Ask your dashboard admin for a new password. They can make one in Team access."; } }, "Forgot password?")),
    err, go, sample ? h("p", { class: "try" }, h("b", {}, "Preview."), " Press Sign in. To see a wrong password, change the password first.") : null);
  const page = h("div", { class: "login" }, h("div", { class: "back", "aria-hidden": "true" }, h("i", { class: "diamond" }), h("i", { class: "diamond two" }), h("img", { class: "wall", src: "logo.svg", alt: "" }), h("img", { class: "wall mirror", src: "logo.svg", alt: "" })), sky, card, h("p", { class: "hi", role: "status" }));
  root.replaceChildren(page);
  const dust = gold(sky, () => page.isConnected); if (!sample) email.focus();

  // The right password: the card turns into gold dust, from the bottom up
  async function leave(name) {
    const hi = page.querySelector(".hi"); hi.textContent = "Welcome" + (name && name !== "You" ? ", " + name : "");
    if (calm()) return;
    const r = card.getBoundingClientRect(), T = 1000; page.classList.remove("wrong"); page.classList.add("right");
    card.animate([{ clipPath: "inset(0 0 0% 0 round 26px)" }, { clipPath: "inset(0 0 100% 0 round 26px)" }], { duration: T, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" });
    dust.burst(r, T);
    await new Promise((ok) => setTimeout(ok, T + 900));
    await page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished;
  }
}

// Gold dust drifting up, and the burst when the card opens
function gold(cv, alive) {
  const c = cv.getContext("2d"), all = []; let W = 0, H = 0, stop = calm(), last = 0;
  const fit = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); };
  const rnd = (a, b) => a + Math.random() * (b - a), one = (y) => ({ x: rnd(0, W), y: y ?? H + 5, vx: rnd(-4, 4), vy: rnd(-22, -6), s: rnd(0.6, 1.9), a: rnd(0.15, 0.6), t: rnd(0, 6), calm: 1 });
  fit(); addEventListener("resize", fit); if (!stop) for (let i = 0; i < 70; i++) all.push(one(rnd(0, H)));
  const frame = (now) => {
    if (stop || !alive()) return removeEventListener("resize", fit);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; c.clearRect(0, 0, W, H);
    for (let i = all.length - 1; i >= 0; i--) {
      const p = all[i]; if (p.wait > 0) { p.wait -= dt; continue; }
      p.t += dt; p.x += (p.vx + Math.sin(p.t * 1.7 + p.s * 9) * (p.calm ? 5 : 26)) * dt; p.y += p.vy * dt; if (!p.calm) { p.vy -= 60 * dt; p.life -= dt; }
      if (p.y < -5 || p.life <= 0) { if (p.calm) all[i] = one(); else all.splice(i, 1); continue; }
      c.globalAlpha = p.calm ? p.a * (0.6 + 0.4 * Math.sin(p.t * 2)) : Math.min(1, p.life * 1.6) * p.a; c.fillStyle = p.c || "#ecd889"; c.fillRect(p.x, p.y, p.s, p.s);
    }
    c.globalAlpha = 1; requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { stop: () => { stop = true; }, burst: (r, T) => { const C = ["#f7eba3", "#e0c57e", "#f6ea99", "#ffffff", "#c49653"]; for (let i = 0; i < 1500; i++) { const y = Math.random(), e = 1 - y; all.push({ x: r.left + Math.random() * r.width, y: r.top + y * r.height, vx: rnd(-26, 26), vy: rnd(-70, -8), s: rnd(1, 2.8), a: rnd(0.5, 1), t: rnd(0, 6), life: rnd(0.6, 1.7), wait: (e * 0.8 + 0.06 + Math.random() * 0.06) * (T / 1000), c: C[i % 5] }); } } };
}
