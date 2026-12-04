// Big on-screen number pad, so the Android keyboard never covers the question.
// The input uses inputmode="none"; a hardware keyboard still works.
const SETS = {
  num: [],
  frac: ["/"],
  money: [".", "GH₵"],
  rem: ["r"],
  neg: ["−"],
  dec: ["."],
  cmp: ["&lt;", "&gt;", "="],
};

/** Attach a pad under `input`. kind: num | frac | money | rem | cmp | neg | dec. onEnter() on ✓. */
export function numpad(input, { kind = "num", onEnter = () => {} } = {}) {
  const pad = document.createElement("div");
  pad.className = "numpad" + (kind === "cmp" ? " cmp" : "");
  // Phone-style layout: 1 2 3 / 4 5 6 / 7 8 9 / [extra] 0 ⌫ / extras… / ✓ Check
  const key = (k, cls = "") => `<button type="button" class="nk ${cls}" data-k="${k}">${k === "del" ? "⌫" : k}</button>`;
  const extra = SETS[kind] || [];
  const keys = kind === "cmp"
    ? [...extra.map((k) => key(k)), key("del", "soft wide")]
    : ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => key(d))
      .concat([extra[0] ? key(extra[0], "soft") : `<span></span>`, key("0"), key("del", "soft")], extra.slice(1).map((k) => key(k, "soft")));
  pad.innerHTML = keys.join("") + `<button type="button" class="nk ok" data-k="ok" aria-label="Check">✓ Check</button>`;
  input.setAttribute("inputmode", "none");
  input.after(pad);
  pad.addEventListener("click", (e) => {
    const b = e.target.closest(".nk");
    if (!b || input.disabled) return;
    const k = b.dataset.k;
    if (k === "ok") return onEnter();
    if (k === "del") input.value = input.value.slice(0, -1);
    else {
      const ch = k === "&lt;" ? "<" : k === "&gt;" ? ">" : k;
      input.value = kind === "cmp" ? ch : input.value + (k === "r" ? " r " : ch);
    }
    input.dispatchEvent(new Event("input"));
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } });
  return pad;
}
