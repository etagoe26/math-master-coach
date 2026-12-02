// Tiny in-browser test harness: tests.html imports every *.test.js, then calls report().
const results = [];
export function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: e && e.message ? e.message : String(e) }); }
}
export function ok(cond, msg = "expected true") { if (!cond) throw new Error(msg); }
export function eq(a, b, msg = "") {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} expected ${B}, got ${A}`);
}
export function report() {
  const out = document.getElementById("out"), sum = document.getElementById("sum");
  const bad = results.filter((r) => !r.ok);
  out.innerHTML = results.map((r) => `<li class="${r.ok ? "p" : "f"}">${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : " — " + r.err.replace(/</g, "&lt;")}</li>`).join("");
  sum.className = bad.length ? "f" : "p";
  sum.textContent = `${results.length - bad.length} passed, ${bad.length} failed`;
  window.__testResults = { passed: results.length - bad.length, failed: bad.length, failures: bad };
}
