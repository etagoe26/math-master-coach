// Parent and child PINs, kept on this device only. PINs are stored as salted SHA-256 hashes, never as
// the digits themselves. This keeps casual hands out of the grown-ups area; it is not bank-grade security
// (anyone who clears the browser's data can start over, which also erases the child's progress).
import { state, saveNow } from "./store.js";
import { esc } from "./format.js";

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

async function hash(pin, salt) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (globalThis.crypto?.subtle) return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
  // Fallback for non-https test setups (crypto.subtle is missing there): a slow-ish FNV-1a mix.
  let h = 0x811c9dc5;
  for (let r = 0; r < 5000; r++) for (const b of data) { h ^= b + r; h = Math.imul(h, 0x01000193) >>> 0; }
  return "f" + h.toString(16);
}
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));

export const hasPin = (kind) => !!state.lock?.[kind];
export async function setPin(kind, pin) {
  const salt = newSalt();
  state.lock = { ...(state.lock || {}), [kind]: { salt, hash: await hash(pin, salt) } };
  saveNow();
}
export function clearPin(kind) {
  if (state.lock) { delete state.lock[kind]; saveNow(); }
}
export async function verifyPin(kind, pin) {
  const rec = state.lock?.[kind];
  return !!rec && (await hash(pin, rec.salt)) === rec.hash;
}

// Wrong-guess lockout, shared by every keypad on the page.
let fails = 0;
let lockedUntil = 0;

/**
 * Big on-screen number pad.
 * opts: { icon, title, sub, extraHtml, limitTries, onSubmit(pin) -> Promise<true | string> }
 * Returning true closes the pad; returning a string shows it as an error and clears the digits.
 */
export function pinPad(host, opts) {
  let pin = "";
  host.innerHTML = `
    <div class="card pin">
      <div class="big">${opts.icon || "\u{1F512}"}</div>
      <h2>${esc(opts.title)}</h2>
      ${opts.sub ? `<p class="muted">${opts.sub}</p>` : ""}
      <div class="dots" aria-label="PIN digits entered"></div>
      <div class="pin-msg" aria-live="polite"></div>
      <div class="keys">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" data-k="${n}">${n}</button>`).join("")}
        <button class="key soft" data-k="del" aria-label="Delete">⌫</button>
        <button class="key" data-k="0">0</button>
        <button class="key ok" data-k="ok" aria-label="Done">✓</button>
      </div>
      ${opts.extraHtml || ""}
    </div>`;
  const dots = host.querySelector(".dots");
  const msg = host.querySelector(".pin-msg");
  const keys = host.querySelectorAll(".key");
  const draw = () => {
    const n = Math.max(4, pin.length);
    dots.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < pin.length ? "on" : ""}"></span>`).join("");
  };
  const setDisabled = (d) => keys.forEach((k) => (k.disabled = d));
  let timer;
  const countdown = () => {
    const left = Math.ceil((lockedUntil - Date.now()) / 1000);
    if (left > 0) {
      setDisabled(true);
      msg.innerHTML = `<span class="bad-msg">Too many tries. Wait ${left} s.</span>`;
      timer = setTimeout(countdown, 500);
    } else { setDisabled(false); msg.textContent = ""; }
  };
  let busy = false;
  const press = async (k) => {
    if (busy || Date.now() < lockedUntil) return;
    if (k === "del") pin = pin.slice(0, -1);
    else if (k === "ok") {
      if (pin.length < 4) { msg.innerHTML = `<span class="muted">Use 4 to 6 digits.</span>`; return; }
      busy = true;
      const res = await opts.onSubmit(pin);
      busy = false;
      if (res === true) { fails = 0; cleanup(); return; }
      pin = "";
      dots.classList.add("shake");
      setTimeout(() => dots.classList.remove("shake"), 400);
      msg.innerHTML = `<span class="bad-msg">${esc(res || "That's not right. Try again.")}</span>`;
      if (opts.limitTries && ++fails >= 5) { fails = 0; lockedUntil = Date.now() + 30000; countdown(); }
    } else if (pin.length < 6) pin += k;
    draw();
  };
  host.querySelector(".keys").addEventListener("click", (e) => {
    const b = e.target.closest(".key");
    if (b) press(b.dataset.k);
  });
  const onKey = (e) => {
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === "Backspace") press("del");
    else if (e.key === "Enter") press("ok");
  };
  document.addEventListener("keydown", onKey);
  const cleanup = () => { document.removeEventListener("keydown", onKey); clearTimeout(timer); };
  window.addEventListener("hashchange", cleanup, { once: true });
  draw();
  if (Date.now() < lockedUntil) countdown();
  return { cleanup };
}

/** Two-step "create a PIN" flow: enter, then enter again to confirm. Resolves with nothing when saved. */
export function createPinFlow(host, { kind, icon, title, sub, extraHtml, onSaved }) {
  const first = () => pinPad(host, {
    icon, title, sub, extraHtml,
    onSubmit: async (p) => { setTimeout(() => second(p)); return true; },
  });
  const second = (p1) => pinPad(host, {
    icon, title: "Enter it again to confirm", sub: "Type the same PIN one more time.",
    extraHtml: `<button class="btn ghost" data-restart>Start over</button>`,
    onSubmit: async (p2) => {
      if (p2 !== p1) return "Those didn't match. Try again, or tap Start over.";
      await setPin(kind, p1);
      setTimeout(onSaved);
      return true;
    },
  });
  host.addEventListener("click", (e) => { if (e.target.closest("[data-restart]")) first(); });
  first();
}
