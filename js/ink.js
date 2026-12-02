// Handwriting canvas for finger or stylus (Apple Pencil, USI pens). Strokes are stored as vectors in a
// 1000-unit-wide coordinate space, so notes re-draw crisply after rotating the tablet.
import { state, save } from "./store.js";

const W = 1000;
export const COLORS = ["#1f2a44", "#1a4fd1", "#c0392b", "#2e8b57", "#8e44ad"];
const HL = "#ffd400";
const SIZES = { S: 2, M: 3.5, L: 6 };

export class InkCanvas {
  constructor(host, { strokes = [], height = 600, background = "lines", onChange = () => {} } = {}) {
    this.host = host;
    this.strokes = strokes;
    this.height = height;
    this.background = background;
    this.onChange = onChange;
    this.tool = { mode: "pen", color: COLORS[0], size: SIZES.M };
    this.cur = null;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "ink";
    host.append(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.applyTouchMode();
    this.bind();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  applyTouchMode() {
    // Always "none": on Android, Chrome applies touch-action to the S Pen too, so "pan-y" would turn
    // downward pen strokes into page scrolls. Finger scrolling is done by hand in bind() instead.
    this.canvas.style.touchAction = "none";
  }

  resize() {
    const cssW = this.host.clientWidth || 600;
    this.scale = cssW / W;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = cssW + "px";
    this.canvas.style.height = this.height * this.scale + "px";
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(this.height * this.scale * dpr);
    this.ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, 0, 0);
    this.redraw();
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    const p = e.pointerType === "pen" ? e.pressure || 0.5 : 0.5;
    return [+((e.clientX - r.left) / this.scale).toFixed(1), +((e.clientY - r.top) / this.scale).toFixed(1), +p.toFixed(2)];
  }

  bind() {
    const c = this.canvas;
    this.lastPen = 0; // time of the last pen contact or hover, for palm rejection
    this.pan = null; // finger-scroll in progress
    c.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "pen") {
        this.lastPen = performance.now();
        if (!state.settings.penSeen) {
          // A stylus was used: let fingers scroll from now on (palm rejection).
          state.settings.penSeen = true;
          state.settings.fingerDraws = false;
          save();
          document.dispatchEvent(new CustomEvent("ink-touchmode"));
        }
      }
      if (e.pointerType === "touch" && !state.settings.fingerDraws) {
        // Fingers scroll the page, but a palm resting while the pen is in use does nothing.
        e.preventDefault();
        if (this.cur || performance.now() - this.lastPen < 1200) return;
        this.pan = { id: e.pointerId, y: e.clientY };
        return;
      }
      if (e.pointerType === "mouse" && e.button > 0) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch { /* capture is a nicety; drawing works without it */ }
      const pt = this.pos(e);
      // S Pen side button held (buttons bit 2) or a pen's eraser end (bit 32) erases.
      const penErase = e.pointerType === "pen" && (e.buttons & 2 || e.buttons & 32);
      if (this.tool.mode === "eraser" || penErase) { this.cur = { erasing: true }; this.erase(pt); return; }
      this.cur = { mode: this.tool.mode, color: this.tool.mode === "hl" ? HL : this.tool.color, size: this.tool.size, pts: [pt] };
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType === "pen") this.lastPen = performance.now(); // includes S Pen hover
      if (this.pan && e.pointerId === this.pan.id) {
        window.scrollBy(0, this.pan.y - e.clientY);
        this.pan.y = e.clientY;
        return;
      }
      if (!this.cur) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const pt = this.pos(ev);
        if (this.cur.erasing) { this.erase(pt); continue; }
        const last = this.cur.pts[this.cur.pts.length - 1];
        this.cur.pts.push(pt);
        if (this.cur.mode === "pen") this.segment(this.cur, last, pt);
      }
      if (this.cur && this.cur.mode === "hl") { this.redraw(); this.drawStroke(this.cur); }
    });
    const end = (e) => {
      if (this.pan && e && e.pointerId === this.pan.id) { this.pan = null; return; }
      if (!this.cur) return;
      if (!this.cur.erasing && this.cur.pts.length) {
        if (this.cur.pts.length === 1) this.cur.pts.push([...this.cur.pts[0]]);
        this.strokes.push(this.cur);
        this.redraw();
        this.onChange();
      }
      this.cur = null;
    };
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") end(e); });
  }

  erase([x, y]) {
    const r = 14;
    const before = this.strokes.length;
    this.strokes = this.strokes.filter((s) => !s.pts.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 < (r + s.size) ** 2));
    if (this.strokes.length !== before) { this.redraw(); this.onChange(); }
  }

  segment(s, a, b) {
    const ctx = this.ctx;
    ctx.strokeStyle = s.color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 1;
    ctx.lineWidth = s.size * (0.6 + 0.8 * b[2]);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  drawStroke(s) {
    const ctx = this.ctx;
    if (s.mode === "hl") {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size * 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
      return;
    }
    for (let i = 1; i < s.pts.length; i++) this.segment(s, s.pts[i - 1], s.pts[i]);
  }

  redraw() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, this.height);
    ctx.lineWidth = 1;
    if (this.background === "lines") {
      ctx.strokeStyle = "#d5dde8";
      for (let y = 44; y < this.height; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    } else if (this.background === "grid") {
      ctx.strokeStyle = "#e2e8f0";
      for (let x = 25; x < W; x += 25) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke(); }
      for (let y = 25; y < this.height; y += 25) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }
    for (const s of this.strokes) this.drawStroke(s);
  }

  undo() { if (this.strokes.pop()) { this.redraw(); this.onChange(); } }
  clear() { this.strokes = []; this.redraw(); this.onChange(); }
  addSpace(h = 500) { this.height += h; this.resize(); this.onChange(); }
  destroy() { this.ro.disconnect(); }
}

/** Toolbar with pens, highlighter, eraser, sizes, undo/clear and the finger-draw toggle. */
export function inkToolbar(ink, { extra = "" } = {}) {
  const bar = document.createElement("div");
  bar.className = "ink-bar";
  bar.innerHTML = `
    ${COLORS.map((c, i) => `<button class="swatch ${i === 0 ? "on" : ""}" data-color="${c}" style="--c:${c}" aria-label="Pen colour"></button>`).join("")}
    <button class="tool" data-mode="hl" title="Highlighter">\u{1F58D}️</button>
    <button class="tool" data-mode="eraser" title="Eraser">\u{1F9FD}</button>
    <span class="sep"></span>
    ${Object.keys(SIZES).map((k) => `<button class="size ${k === "M" ? "on" : ""}" data-size="${k}">${k}</button>`).join("")}
    <span class="sep"></span>
    <button class="tool" data-act="undo" title="Undo">↩️</button>
    <button class="tool" data-act="clear" title="Clear page">\u{1F5D1}️</button>
    <button class="tool finger" data-act="finger" title="Finger draws or scrolls"></button>
    ${extra}`;
  const fingerBtn = bar.querySelector('[data-act="finger"]');
  const showFinger = () => {
    fingerBtn.textContent = state.settings.fingerDraws ? "✍️ Finger draws" : "\u{1F590}️ Finger scrolls";
    ink.applyTouchMode();
  };
  showFinger();
  document.addEventListener("ink-touchmode", showFinger);
  const select = (sel, el) => { bar.querySelectorAll(sel).forEach((b) => b.classList.remove("on")); el.classList.add("on"); };
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.color) { ink.tool.mode = "pen"; ink.tool.color = b.dataset.color; select(".swatch, .tool[data-mode]", b); }
    else if (b.dataset.mode) { ink.tool.mode = b.dataset.mode; select(".swatch, .tool[data-mode]", b); }
    else if (b.dataset.size) { ink.tool.size = SIZES[b.dataset.size]; select(".size", b); }
    else if (b.dataset.act === "undo") ink.undo();
    else if (b.dataset.act === "clear") { if (confirm("Clear everything you drew here?")) ink.clear(); }
    else if (b.dataset.act === "finger") {
      state.settings.fingerDraws = !state.settings.fingerDraws;
      save();
      document.dispatchEvent(new CustomEvent("ink-touchmode"));
    }
  });
  return bar;
}
