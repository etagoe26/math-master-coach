"""Draw the app icons with no extra packages (pure Python PNG writer).

    python3 tools/make_icons.py icons/

The icon: a gold "cedi coin" with a dark-green 4 on green, plus a white tick badge.
"""
import math, struct, sys, zlib

GREEN, GOLD, DARK, WHITE = (31, 111, 92), (242, 183, 5), (18, 63, 52), (255, 255, 255)


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def colour_at(x, y, s, mask, rf):
    """Colour of one sample point (x, y in 0..1 units), or None when transparent."""
    if not mask:
        r = rf
        cx, cy = min(max(x, r), 1 - r), min(max(y, r), 1 - r)
        if r and math.hypot(x - cx, y - cy) > r:
            return None
    pad = 0.22 if mask else 0.14
    # tick badge (on top)
    br = 0.13 if mask else 0.16
    bx = by = 1 - pad - br * 0.4
    d = math.hypot(x - bx, y - by)
    if d <= br:
        w = 0.035
        tick = min(seg_dist(x, y, bx - br * .5, by, bx - br * .1, by + br * .45), seg_dist(x, y, bx - br * .1, by + br * .45, bx + br * .55, by - br * .45))
        if tick <= w / 2:
            return GREEN
        return DARK if d > br - 0.012 else WHITE
    # coin
    R = 0.5 - pad
    d = math.hypot(x - 0.5, y - 0.5)
    if d <= R:
        # the digit 4, as three thick strokes
        k = 0.62 if mask else 0.75
        def P(u, v):
            return 0.5 + (u - 0.5) * k, 0.5 + (v - 0.5) * k
        w = 0.085 * k / 0.75
        strokes = [(P(0.56, 0.22), P(0.30, 0.62)), (P(0.30, 0.62), P(0.70, 0.62)), (P(0.58, 0.40), P(0.58, 0.80))]
        if any(seg_dist(x, y, *a, *b) <= w / 2 for a, b in strokes):
            return DARK
        return DARK if d > R - 0.018 else GOLD
    return GREEN


def render(size, mask=False, rf=0.22, ss=3):
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for i in range(ss):
                for j in range(ss):
                    c = colour_at((px + (i + .5) / ss) / size, (py + (j + .5) / ss) / size, size, mask, rf)
                    if c:
                        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 255
            n = ss * ss
            a = acc[3] // n
            if a:
                k = acc[3] / 255
                row += bytes([int(acc[0] / k), int(acc[1] / k), int(acc[2] / k), a])
            else:
                row += b"\0\0\0\0"
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")


out = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "icons"
for name, size, mask, rf in [("icon-192", 192, False, .22), ("icon-512", 512, False, .22), ("icon-maskable-512", 512, True, 0), ("apple-touch-icon", 180, False, 0)]:
    open(f"{out}/{name}.png", "wb").write(render(size, mask, rf))
print("icons written to", out)
