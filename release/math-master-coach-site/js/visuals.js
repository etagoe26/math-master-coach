// SVG drawings for questions and worked examples. svg(visual) returns markup ("" for unknown kinds).
import { grp } from "./format.js";

const C = { blue: "var(--blue)", green: "var(--green)", gold: "var(--gold)", line: "var(--line)", ink: "var(--ink)", soft: "var(--soft)", orange: "var(--orange)" };
const lab = (n) => (typeof n === "string" ? n : Number.isInteger(n) ? grp(n) : n.toFixed(2));
const wrap = (w, h, body, label) => `<svg class="vis" viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px" role="img" aria-label="${label}">${body}</svg>`;

function numberLine({ from, to, marks = [], point, jumps = [] }) {
  const W = 640, H = 110, x0 = 30, x1 = W - 30, span = to - from || 1;
  const X = (v) => x0 + ((v - from) / span) * (x1 - x0);
  let b = `<line x1="${x0}" y1="70" x2="${x1}" y2="70" stroke="${C.ink}" stroke-width="3"/>`;
  for (const m of marks) b += `<line x1="${X(m)}" y1="60" x2="${X(m)}" y2="80" stroke="${C.ink}" stroke-width="2"/><text x="${X(m)}" y="102" text-anchor="middle" font-size="16" fill="${C.ink}">${lab(m)}</text>`;
  for (const [a, c] of jumps) {
    const xa = X(a), xc = X(c), mid = (xa + xc) / 2;
    b += `<path d="M${xa} 62 Q${mid} 10 ${xc} 62" fill="none" stroke="${C.orange}" stroke-width="3" marker-end="url(#ah)"/>`;
  }
  if (point !== undefined) b += `<circle cx="${X(point)}" cy="70" r="8" fill="${C.blue}"/><text x="${X(point)}" y="48" text-anchor="middle" font-size="16" font-weight="700" fill="${C.blue}">${lab(point)}</text>`;
  const defs = `<defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="${C.orange}"/></marker></defs>`;
  return wrap(W, H, defs + b, "number line");
}

function blocks({ th = 0, h = 0, t = 0, o = 0 }) {
  let x = 10, b = "";
  const col = (label, n, draw, w) => { const start = x; for (let i = 0; i < n; i++) { b += draw(x); x += w; } if (n) { b += `<text x="${(start + x - w * 0.3) / 2}" y="150" text-anchor="middle" font-size="15" fill="${C.ink}">${n} ${label}</text>`; x += 18; } };
  col("thousands", th, (X) => `<rect x="${X}" y="20" width="40" height="40" fill="${C.gold}" stroke="${C.ink}"/><rect x="${X + 8}" y="12" width="40" height="40" fill="none" stroke="${C.ink}" opacity=".5"/>`, 52);
  col("hundreds", h, (X) => `<rect x="${X}" y="20" width="44" height="100" fill="${C.blue}" opacity=".85" stroke="${C.ink}"/>`, 50);
  col("tens", t, (X) => `<rect x="${X}" y="20" width="10" height="100" fill="${C.green}" stroke="${C.ink}"/>`, 16);
  col("ones", o, (X) => `<rect x="${X}" y="110" width="10" height="10" fill="${C.orange}" stroke="${C.ink}"/>`, 14);
  if (!b) return wrap(200, 60, `<text x="10" y="35" font-size="16">0</text>`, "no blocks");
  return wrap(Math.max(220, x), 160, b, "place value blocks");
}

function groups({ n, size, extra = 0, shaded = 0 }) {
  const per = Math.min(size, 12), cols = Math.min(n, 5), rows = Math.ceil(n / cols);
  const gw = 112, gh = 26 + Math.ceil(per / 4) * 22, W = cols * gw + 10 + (extra ? 90 : 0), H = rows * (gh + 12) + 10;
  let b = "";
  for (let g = 0; g < n; g++) {
    const gx = 10 + (g % cols) * gw, gy = 10 + Math.floor(g / cols) * (gh + 12);
    b += `<rect x="${gx}" y="${gy}" width="${gw - 12}" height="${gh}" rx="14" fill="${g < shaded ? "#fff3c4" : C.soft}" stroke="${C.line}" stroke-width="2"/>`;
    for (let i = 0; i < per; i++) b += `<circle cx="${gx + 16 + (i % 4) * 22}" cy="${gy + 18 + Math.floor(i / 4) * 22}" r="7" fill="${C.blue}"/>`;
  }
  for (let i = 0; i < extra; i++) b += `<circle cx="${W - 70 + (i % 3) * 22}" cy="${24 + Math.floor(i / 3) * 22}" r="7" fill="${C.orange}"/>`;
  return wrap(W, H, b, `${n} groups of ${size}`);
}

function array({ r, c }) {
  const s = 26, W = c * s + 20, H = r * s + 20;
  let b = "";
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) b += `<circle cx="${10 + j * s + s / 2}" cy="${10 + i * s + s / 2}" r="9" fill="${C.blue}"/>`;
  return wrap(W, H, b, `${r} rows of ${c}`);
}

const barRow = (y, parts, shaded, W = 600, h = 50) => {
  let b = "";
  const w = W / parts;
  for (let i = 0; i < parts; i++) b += `<rect x="${10 + i * w}" y="${y}" width="${w}" height="${h}" fill="${i < shaded ? C.gold : "#fff"}" stroke="${C.ink}" stroke-width="2"/>`;
  return b;
};
const fracBar = ({ parts, shaded }) => wrap(620, 70, barRow(10, parts, shaded), `bar with ${shaded} of ${parts} parts shaded`);
const fracBars = ({ rows }) => wrap(620, rows.length * 64 + 6, rows.map(([p, s], i) => barRow(8 + i * 64, p, s)).join(""), "fraction bars");

function fracCircle({ parts, shaded }) {
  const r = 70, cx = 80, cy = 80;
  let b = "";
  for (let i = 0; i < parts; i++) {
    const a0 = (i / parts) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / parts) * 2 * Math.PI - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    b += `<path d="M${cx} ${cy} L${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} Z" fill="${i < shaded ? C.gold : "#fff"}" stroke="${C.ink}" stroke-width="2"/>`;
  }
  return wrap(160, 160, b, `circle with ${shaded} of ${parts} parts shaded`);
}

function bar({ whole, parts }) {
  const W = 600, nums = parts.map((p) => (typeof p === "number" ? p : null));
  const known = nums.reduce((s, v) => s + (v || 0), 0);
  const widths = parts.map((p) => (typeof p === "number" ? p : whole - known) / whole * W);
  let x = 10, b = `<rect x="10" y="10" width="${W}" height="44" fill="${C.soft}" stroke="${C.ink}" stroke-width="2"/><text x="${10 + W / 2}" y="38" text-anchor="middle" font-size="18" font-weight="700">${lab(whole)}</text>`;
  parts.forEach((p, i) => {
    b += `<rect x="${x}" y="64" width="${widths[i]}" height="44" fill="${typeof p === "number" ? "#fff" : "#fff3c4"}" stroke="${C.ink}" stroke-width="2"/><text x="${x + widths[i] / 2}" y="92" text-anchor="middle" font-size="18">${typeof p === "number" ? lab(p) : "?"}</text>`;
    x += widths[i];
  });
  return wrap(620, 118, b, "bar model");
}

function area({ w: [t, o], h }) {
  const W = 600, tw = (t / (t + o)) * W * 0.85 + 40, ow = W - tw;
  const b = `<rect x="10" y="30" width="${tw}" height="90" fill="${C.soft}" stroke="${C.ink}" stroke-width="2"/><rect x="${10 + tw}" y="30" width="${ow}" height="90" fill="#fff3c4" stroke="${C.ink}" stroke-width="2"/>
    <text x="${10 + tw / 2}" y="22" text-anchor="middle" font-size="18">${t}</text><text x="${10 + tw + ow / 2}" y="22" text-anchor="middle" font-size="18">${o}</text>
    <text x="${10 + tw / 2}" y="82" text-anchor="middle" font-size="18">${t} × ${h}</text><text x="${10 + tw + ow / 2}" y="82" text-anchor="middle" font-size="18">${o} × ${h}</text>
    <text x="${W + 16}" y="80" font-size="18">${h}</text>`;
  return wrap(640, 130, b, `${t} + ${o} times ${h}`);
}

const KINDS = { numberLine, blocks, groups, array, fracBar, fracBars, fracCircle, bar, area };
export function svg(visual) {
  const f = visual && KINDS[visual.kind];
  return f ? f(visual) : "";
}

/** A bar of equal parts the child taps to shade. onChange(count) after each tap. */
export function shadeBar(host, parts, onChange) {
  host.innerHTML = `<div class="shade-bar" role="group" aria-label="Tap parts to shade">${Array.from({ length: parts }, (_, i) =>
    `<button type="button" class="shade-part" data-i="${i}" aria-pressed="false"></button>`).join("")}</div>
    <div class="shade-count muted">0 of ${parts} parts shaded</div>`;
  const count = () => host.querySelectorAll(".shade-part.on").length;
  host.querySelector(".shade-bar").addEventListener("click", (e) => {
    const b = e.target.closest(".shade-part");
    if (!b) return;
    b.classList.toggle("on");
    b.setAttribute("aria-pressed", b.classList.contains("on"));
    host.querySelector(".shade-count").textContent = `${count()} of ${parts} parts shaded`;
    onChange(count());
  });
  return { count };
}
