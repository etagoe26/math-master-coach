export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Content markup -> HTML. Content strings are trusted (they ship with the app); user text must use esc(). */
export function fmt(s) {
  if (s == null) return "";
  if (typeof s === "object" && s.code != null) {
    return (s.prompt ? `<p>${fmt(s.prompt)}</p>` : "") + `<pre class="code">${esc(s.code)}</pre>`;
  }
  return String(s).replace(/\^\{?(-?[\dnt]+)\}?/g, "<sup>$1</sup>");
}

/** Group thousands with a no-break space, Cambridge style: 3 472, 10 000. */
export function grp(n) {
  const neg = n < 0;
  const [i, d] = String(Math.abs(n)).split(".");
  return (neg ? "−" : "") + i.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + (d !== undefined ? "." + d : "");
}

/** Ghana cedis: whole amounts as GH₵20, otherwise two decimals (GH₵4.50). */
export function money(n) {
  const r = Math.round(n * 100) / 100;
  return "GH₵" + (Number.isInteger(r) ? grp(r) : grp(Math.floor(r)) + "." + String(Math.round((r % 1) * 100)).padStart(2, "0"));
}

export function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
