"""Draw the Memory Devourer, the Overstuffed Tome, the Phantom Express, the Silent Collapse,
and what is left of each once its spell is repaired, as pixel art."""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from draw_giant import INK, LIGHT, MOSS, STONE, Canvas

# Ramps run from shadow to highlight.
PLUM = [(44, 18, 58), (74, 30, 88), (112, 44, 112), (154, 64, 128), (196, 92, 138), (234, 138, 150)]
LIP = [(84, 24, 70), (130, 40, 92), (184, 64, 106), (226, 100, 116), (248, 148, 134)]
BELLY = [(104, 40, 74), (146, 60, 82), (190, 92, 86), (228, 134, 92), (248, 180, 112)]
MAW = [(30, 6, 30), (52, 10, 40), (84, 18, 48), (120, 30, 58)]
IVORY = [(112, 82, 92), (170, 140, 122), (220, 196, 154), (248, 232, 190), (255, 250, 226)]
BRASS = [(66, 36, 42), (116, 68, 44), (170, 110, 48), (222, 162, 62), (255, 214, 108)]
GLOW = [(166, 82, 54), (228, 138, 58), (255, 190, 80), (255, 225, 132), (255, 250, 216)]
LEATHER = [(46, 14, 26), (80, 24, 34), (118, 38, 40), (158, 58, 44), (194, 90, 56), (222, 128, 74)]
PAGE = [(106, 76, 88), (152, 118, 108), (196, 166, 134), (228, 206, 164), (248, 232, 196), (255, 248, 224)]
RIBBON = [(72, 14, 52), (130, 26, 68), (190, 44, 74), (238, 84, 82)]
GHOST = [(22, 28, 62), (34, 50, 92), (46, 82, 118), (64, 120, 140), (100, 168, 166), (160, 216, 196)]
IRON = [(18, 20, 44), (28, 34, 68), (40, 52, 92), (56, 76, 116), (80, 110, 144), (120, 158, 178)]
MIST = [(56, 90, 128), (84, 132, 156), (124, 178, 182), (170, 220, 206), (218, 250, 232)]
SPOOK = (222, 255, 214)
ASH = [(78, 76, 94), (106, 104, 122), (138, 136, 152), (172, 170, 184), (204, 202, 214), (232, 230, 238)]
GREY = [(36, 34, 50), (58, 56, 74), (84, 82, 100), (116, 114, 130), (152, 150, 164), (194, 192, 202)]
RED = [(86, 18, 44), (142, 30, 50), (206, 56, 52), (240, 106, 66), (255, 162, 102)]
BLUE = [(24, 32, 96), (34, 60, 148), (44, 104, 196), (70, 160, 226), (140, 210, 246)]
GOLD = [(112, 60, 34), (176, 104, 32), (232, 160, 38), (255, 206, 62), (255, 238, 132)]
GREEN = [(14, 62, 58), (22, 104, 70), (48, 152, 76), (108, 196, 78), (184, 232, 104)]
VIOLET = [(54, 28, 92), (88, 46, 138), (132, 72, 180), (176, 112, 212), (220, 164, 236)]
PINK = [(112, 34, 84), (170, 56, 110), (228, 96, 138), (250, 142, 164), (255, 196, 200)]
WOOD = [(40, 22, 36), (68, 38, 44), (102, 58, 48), (142, 86, 56), (184, 122, 72), (216, 164, 100)]


# ---------------------------------------------------------------- shapes


def oval(cx, cy, rx, ry, power=2.0, turn=0.0):
    """Pixels of a (super)ellipse, optionally turned by some degrees."""
    out = set()
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    reach = int(max(rx, ry) * 1.3) + 2
    for y in range(int(cy) - reach, int(cy) + reach + 1):
        for x in range(int(cx) - reach, int(cx) + reach + 1):
            dx, dy = x - cx, y - cy
            u, v = (dx * c + dy * s) / rx, (-dx * s + dy * c) / ry
            if abs(u) ** power + abs(v) ** power <= 1.02:
                out.add((x, y))
    return out


def poly(*points):
    pad = 40
    image = Image.new("1", (240, 240))
    ImageDraw.Draw(image).polygon([(x + pad, y + pad) for x, y in points], fill=1, outline=1)
    box = image.getbbox()
    if not box:
        return set()
    px = image.load()
    return {(x - pad, y - pad) for x in range(box[0], box[2]) for y in range(box[1], box[3]) if px[x, y]}


def rect(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1) for y in range(y0, y1)}


def curve(points, steps=60):
    """A smooth path through the control points (one Bezier of any degree)."""
    path = []
    for i in range(steps + 1):
        t = i / steps
        level = list(points)
        while len(level) > 1:
            level = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(level, level[1:])]
        path.append(level[0])
    return path


def tube(points, r0, r1=None, steps=90):
    """A tapering limb, tail, strand or branch."""
    r1 = r0 if r1 is None else r1
    out = set()
    for i, (cx, cy) in enumerate(curve(points, steps)):
        r = r0 + (r1 - r0) * i / steps
        for y in range(int(cy - r - 1), int(cy + r + 2)):
            for x in range(int(cx - r - 1), int(cx + r + 2)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + .3:
                    out.add((x, y))
    return out


def turned(points, cx, cy, degrees):
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in points]


def grow(pixels, by):
    reach = [(dx, dy) for dx in range(-by, by + 1) for dy in range(-by, by + 1) if abs(dx) + abs(dy) <= by]
    return {(x + dx, y + dy) for x, y in pixels for dx, dy in reach}


# ---------------------------------------------------------------- painting


def band(level, ramp):
    return ramp[max(0, min(len(ramp) - 1, int(level * len(ramp))))]


def mix(a, b, t):
    return tuple(int(p + (q - p) * t) for p, q in zip(a, b))


class Art(Canvas):
    def paint(self, pixels, color, within=None):
        for p in pixels:
            if within is None or p in within:
                self.px[p] = color

    def tint(self, pixels, color, t):
        """Blend a color over what is already there; empty space stays empty."""
        for p in pixels:
            if p in self.px and self.px[p] != INK:
                self.px[p] = mix(self.px[p], color, t)

    def shadow(self, pixels, dx=3, dy=4, t=.38):
        cast = {(x + dx, y + dy) for x, y in pixels} - pixels
        self.tint(cast, (16, 8, 36), t)

    def ink(self, pixels, width=2, color=INK):
        self.paint(grow(pixels, width) - pixels, color)

    def part(self, pixels, ramp, bevel=8, tone=0.0, outline=2, cast=True, fall=0.0, tube_y=None, clip=None):
        """Fill a shape as a rounded solid lit from the upper left, then ink around it."""
        if clip is not None:
            pixels = pixels & clip
        if not pixels:
            return pixels
        far = 10 ** 6
        dist = {p: far for p in pixels}
        order = sorted(pixels, key=lambda p: (p[1], p[0]))
        for steps, seq in ((((-1, 0, 1), (0, -1, 1), (-1, -1, 1.4), (1, -1, 1.4)), order),
                           (((1, 0, 1), (0, 1, 1), (1, 1, 1.4), (-1, 1, 1.4)), order[::-1])):
            for x, y in seq:
                best = dist[x, y]
                for dx, dy, cost in steps:
                    q = (x + dx, y + dy)
                    best = min(best, dist[q] + cost if q in dist else cost)
                dist[x, y] = best
        height = {p: math.sqrt(max(0, bevel ** 2 - (bevel - min(d, bevel)) ** 2)) for p, d in dist.items()}
        smooth = {}
        for x, y in pixels:
            near = [height.get((x + i, y + j), 0) for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2)]
            smooth[x, y] = sum(near) / 25
        top = min(y for _, y in pixels)
        tall = max(y for _, y in pixels) - top + 1
        if cast:
            self.shadow(pixels)
        if outline:
            self.ink(pixels, outline)
        for x, y in pixels:
            here = smooth[x, y]
            if tube_y:
                v = max(-1, min(1, (y - tube_y[0]) / tube_y[1]))
                nx, ny, nz = 0, v, math.sqrt(max(0, 1 - v * v))
            else:
                gx = (smooth.get((x + 1, y), 0) - smooth.get((x - 1, y), 0)) / 2
                gy = (smooth.get((x, y + 1), 0) - smooth.get((x, y - 1), 0)) / 2
                gx, gy = gx * 1.5, gy * 1.5
                norm = math.sqrt(gx * gx + gy * gy + 1)
                nx, ny, nz = -gx / norm, -gy / norm, 1 / norm
            lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
            level = .22 + .66 * lit + tone - fall * (y - top) / tall
            if here < 0:
                level = 0
            self.px[x, y] = band(level, ramp)
        return pixels

    def line(self, points, color, width=0, within=None):
        length = sum(math.dist(a, b) for a, b in zip(points, points[1:]))
        for cx, cy in curve(points, max(2, int(length * 2))):
            for dx in range(-width, width + 1):
                for dy in range(-width, width + 1):
                    if abs(dx) + abs(dy) <= width:
                        p = (round(cx) + dx, round(cy) + dy)
                        if within is None or p in within:
                            self.px[p] = color

    def dots(self, color, *points):
        for p in points:
            self.px[p] = color

    def spark(self, x, y, color=GLOW[4], size=2):
        for i in range(-size, size + 1):
            self.px[x + i, y] = color
            self.px[x, y + i] = color

    def fade(self, amount, region=None):
        """Dissolve pixels in an ordered pattern. amount(x, y) runs from 0 (solid) to 1 (gone)."""
        bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
        for x, y in list(self.px):
            if region is not None and (x, y) not in region:
                continue
            if amount(x, y) > (bayer[(y % 4) * 4 + x % 4] + .5) / 16:
                del self.px[x, y]


# ---------------------------------------------------------------- shared props


def lantern(a, cx, cy, w=16, h=22, tilt=0, note=True, glow=True):
    """A stored message: a brass lantern with a sealed letter showing in the glass."""
    top, bottom = cy - h / 2, cy + h / 2
    cap_h, base_h = max(3, h * .2), max(2, h * .13)

    def shape(*points):
        return poly(*turned(points, cx, cy, tilt))

    cap = shape((cx - w * .26, top + 2), (cx + w * .26, top + 2), (cx + w * .5, top + 2 + cap_h),
                (cx - w * .5, top + 2 + cap_h))
    glass = shape((cx - w * .34, top + 2 + cap_h), (cx + w * .34, top + 2 + cap_h),
                  (cx + w * .46, cy - h * .06), (cx + w * .46, cy + h * .16), (cx + w * .32, bottom - base_h),
                  (cx - w * .32, bottom - base_h), (cx - w * .46, cy + h * .16), (cx - w * .46, cy - h * .06))
    base = shape((cx - w * .42, bottom - base_h), (cx + w * .42, bottom - base_h),
                 (cx + w * .3, bottom), (cx - w * .3, bottom))
    ring_x, ring_y = turned([(cx, top)], cx, cy, tilt)[0]
    ring = oval(ring_x, ring_y, max(2.4, w * .2), max(2.4, w * .2))
    hole = oval(ring_x, ring_y, max(1, w * .09), max(1, w * .09))
    body = cap | glass | base | (ring - hole)
    a.ink(body, 2 if w > 10 else 1)
    a.paint(ring - hole, BRASS[3])
    mx, my = turned([(cx, cy + h * .06)], cx, cy, tilt)[0]
    for x, y in glass:
        d = math.hypot((x - mx) / (w * .5), (y - my) / (h * .36))
        a.px[x, y] = GLOW[4] if d < .42 else GLOW[3] if d < .72 else GLOW[2] if d < 1.0 else GLOW[1]
    for side in (-.3, .3):
        a.line(turned([(cx + w * side * 1.05, top + 2 + cap_h), (cx + w * side * 1.3, cy + h * .06),
                       (cx + w * side, bottom - base_h)], cx, cy, tilt), BRASS[1], 0, within=glass)
    if note and w >= 12:
        ew, eh = max(3, int(w * .24)), max(2, int(h * .12))
        x, y = round(mx), round(my)
        a.ink(rect(x - ew, y - eh, x + ew + 1, y + eh + 1), 1, BRASS[0])
        a.paint(rect(x - ew, y - eh, x + ew + 1, y + eh + 1), IVORY[4])
        a.line([(x - ew, y - eh), (x, y + 1)], BRASS[1], 0)
        a.line([(x + ew, y - eh), (x, y + 1)], BRASS[1], 0)
        a.dots(RIBBON[2], (x, y + 1), (x, y))
    for piece in (cap, base):
        a.part(piece, BRASS, bevel=4, outline=0, cast=False, tone=.08)
        a.paint(grow(piece, 1) & glass, BRASS[0])
    if glow:
        a.tint(grow(body, 5) - grow(body, 2), GLOW[2], .28)


# ---------------------------------------------------------------- The Memory Devourer


def devourer(path):
    a = Art(156, 168, 3)

    # Tail and feet sit behind the belly.
    a.part(tube([(120, 126), (156, 138), (153, 90), (138, 100)], 9, 2.4), PLUM, bevel=8, tone=-.04)
    for foot_x in (72, 116):
        a.part(oval(foot_x, 138, 15, 10, 2.4), PLUM, bevel=8, tone=-.12)
        for i in (-8, 0, 8):
            a.part(poly((foot_x + i - 3, 142), (foot_x + i + 2, 142), (foot_x + i - 3, 150)), IVORY, bevel=2,
                   outline=1, cast=False)

    # Horns.
    for points, tone in (([(80, 40), (60, 30), (64, 6)], .06), ([(112, 38), (134, 30), (134, 6)], -.04)):
        horn = tube(points, 8, 1)
        a.part(horn, IVORY, bevel=6, tone=tone, cast=False)
        for t in (.3, .52, .72):
            x, y = curve(points, 100)[int(t * 100)]
            a.line([(x - 6, y + 2), (x, y + 4), (x + 6, y - 1)], IVORY[1], 0, within=horn)

    body = oval(94, 84, 48, 53, 2.25) | oval(70, 58, 32, 26) | oval(74, 98, 32, 24)
    a.part(body, PLUM, bevel=38, tone=.04, fall=.14)
    for x, y, r in ((124, 58, 6), (132, 74, 4), (115, 46, 4), (130, 91, 3), (118, 68, 3)):
        a.paint(oval(x, y, r, r * .8), PLUM[1], within=body)
        a.paint(oval(x - 1, y - 1, r - 2, (r - 2) * .8), PLUM[2], within=body)

    # A stretched belly, with the lanterns it has already swallowed showing through.
    belly = oval(98, 114, 34, 28, 2.2) & body
    a.part(belly, BELLY, bevel=22, outline=1, cast=False, tone=-.02)
    for x, y, tilt in ((104, 101, -20), (94, 122, 14), (115, 125, 34)):

        def shape(*points, x=x, y=y, tilt=tilt):
            return poly(*turned([(x + u, y + v) for u, v in points], x, y, tilt)) & belly

        a.tint(oval(x, y, 11, 13) & belly, GLOW[2], .45)
        cap = shape((-3, -8), (3, -8), (6, -5), (-6, -5))
        glass = shape((-4, -5), (4, -5), (6, -1), (5, 5), (-5, 5), (-6, -1))
        base = shape((-5, 6), (5, 6), (3, 8), (-3, 8))
        ring_x, ring_y = turned([(x, y - 10)], x, y, tilt)[0]
        ring = (oval(ring_x, ring_y, 2.6, 2.6) - oval(ring_x, ring_y, 1, 1)) & belly
        a.ink(cap | glass | base | ring, 1, BELLY[0])
        a.paint(glass, GLOW[3])
        a.paint(oval(x, y, 2.8, 3.6) & glass, GLOW[4])
        for side in (-3.6, 3.6):
            a.line(turned([(x + side, y - 5), (x + side * 1.2, y + 5)], x, y, tilt), GLOW[1], 0, within=glass)
        a.paint(cap | base | ring, BELLY[0])
    for points in ([(68, 104), (66, 116), (74, 128)], [(128, 102), (131, 114), (125, 128)]):
        a.line(points, BELLY[1], 0, within=belly)

    # The gaping mouth, jutting toward the traveler.
    lips = oval(61, 75, 34, 24, 2.25, -6)
    a.part(lips, LIP, bevel=9, tone=.03)
    maw = oval(59, 75, 28, 17.5, 2.3, -6)
    a.ink(maw, 2)
    for x, y in maw:
        d = math.hypot((x - 68) / 24, (y - 74) / 15)
        a.px[x, y] = MAW[0] if d < .55 else MAW[1] if d < .9 else MAW[2]
    tongue = (oval(67, 89, 18, 8, 2, -10)) & maw
    a.part(tongue, LIP, bevel=6, outline=1, cast=False, tone=-.02)
    a.line([(55, 90), (68, 85), (80, 85)], LIP[0], 0, within=tongue)
    for x, y, tall in ((36, 66, 8), (45, 61, 11), (56, 58, 8), (67, 58, 10), (77, 61, 7)):
        tooth = poly((x, y - 4), (x + 8, y - 3), (x + 3, y + tall))
        a.part(tooth, IVORY, bevel=3, outline=1, cast=False, tone=.1)
    for x, y, tall in ((42, 90, 8), (52, 93, 6), (74, 89, 7)):
        tooth = poly((x, y + 3), (x + 8, y + 3), (x + 4, y - tall))
        a.part(tooth, IVORY, bevel=3, outline=1, cast=False, tone=.06)

    # Greedy eyes under a heavy brow.
    for cx, cy, rx, ry, slope in ((63, 41, 10, 9, 1), (92, 39, 9, 8.5, -1)):
        eye = oval(cx, cy, rx, ry)
        lid = poly((cx - 14, cy - 14), (cx + 14, cy - 14), (cx + 14, cy - 3 - 4 * slope), (cx - 14, cy - 3 + 4 * slope))
        open_eye = eye - lid
        a.ink(open_eye, 2)
        a.paint(open_eye, (255, 208, 74))
        a.paint(oval(cx - 1, cy - 1, rx - 3, ry - 2) & open_eye, (255, 238, 140))
        a.paint(oval(cx - 3, cy + 2, 2.1, 4) & open_eye, INK)
        a.dots((255, 255, 240), (cx - 5, cy), (cx - 4, cy), (cx - 5, cy + 1))
        brow = tube([(cx - rx - 2, cy - 5 + 4 * slope), (cx + rx + 2, cy - 5 - 4 * slope)], 3.4)
        a.part(brow, PLUM, bevel=4, outline=1, cast=False, tone=-.08)

    # One lantern is already between its jaws.
    lantern(a, 36, 75, 19, 25, tilt=-24)

    # A second is being sucked in, and a third behind it.
    lantern(a, 15, 43, 14, 19, tilt=32)
    lantern(a, 34, 16, 11, 15, tilt=52, note=False)
    wind = (150, 196, 236)
    for points in ([(3, 57), (10, 68), (19, 73)], [(19, 57), (23, 61), (28, 62)], [(3, 24), (5, 30), (8, 33)],
                   [(20, 13), (16, 18), (14, 26)], [(5, 84), (13, 85), (20, 82)]):
        a.ink({(round(x), round(y)) for x, y in curve(points, 40)}, 1)
        a.line(points, wind, 0)

    # The near arm dangles its next meal by the ring.
    a.part(tube([(82, 102), (58, 130), (34, 100)], 10, 7), PLUM, bevel=9, tone=.07)
    lantern(a, 27, 115, 18, 22, tilt=6)
    hand = oval(32, 99, 10, 8, 2.3, 18)
    a.part(hand, PLUM, bevel=7, tone=.1)
    for x, y, dx in ((23, 101, 1), (29, 104, 0)):
        claw = poly((x - 2, y - 2), (x + 3, y - 2), (x + dx, y + 5))
        a.part(claw, IVORY, bevel=2, outline=1, cast=False, tone=.1)

    # The far hand pats a full stomach.
    a.part(tube([(136, 90), (148, 108), (126, 111)], 7.5, 5.5), PLUM, bevel=7, tone=.02)
    paw = oval(124, 112, 7, 6)
    a.part(paw, PLUM, bevel=5, tone=.06)
    for y in (109, 114):
        a.line([(117, y), (121, y + 1)], INK, 0)

    a.save(path)


def devourer_fallen(path):
    """The same lanterns, shelved in tidy rows: one column to each caller."""
    a = Art(156, 116, 5)
    tags = [RED, BLUE, GOLD, GREEN, VIOLET, PINK]
    columns = [28, 48, 68, 88, 108, 128]
    back = rect(16, 66, 142, 110)
    a.ink(back, 2)
    a.paint(back, (30, 20, 46))
    for x in range(36, 140, 20):
        a.paint(rect(x, 66, x + 4, 110), WOOD[1])
        a.paint(rect(x, 66, x + 1, 110), WOOD[2])
    for x, tag in zip(columns, tags):
        for y in (78, 102):
            lantern(a, x, y, 15, 16, glow=False)
            a.tint(oval(x, y, 11, 11) - oval(x, y, 7, 8), GLOW[2], .2)

    for x0 in (8, 138):
        a.part(rect(x0, 62, x0 + 11, 115), WOOD, bevel=4, tone=-.02)
        a.line([(x0 + 5, 70), (x0 + 6, 86), (x0 + 5, 104)], WOOD[1], 0)
    for y0, y1 in ((61, 67), (87, 92), (111, 116)):
        plank = rect(8, y0, 149, y1 - 1)
        a.part(plank, WOOD, bevel=3, tone=.04, cast=y0 < 100)
        a.paint(rect(9, y0, 148, y0 + 1), WOOD[5])
        for x in range(22, 142, 33):
            a.line([(x, y0 + 3), (x + 9, y0 + 3)], WOOD[2], 0)
    for x, tag in zip(columns, tags):
        for y in (87, 111):
            swatch = poly((x - 4, y + 1), (x + 4, y + 1), (x + 4, y + 7), (x, y + 5), (x - 4, y + 7))
            if y > 100:
                swatch = rect(x - 4, y + 1, x + 5, y + 4)
            a.ink(swatch, 1)
            a.paint(swatch, tag[2])
            a.paint(rect(x - 4, y + 1, x + 5, y + 2), tag[3])

    # The overflow, stood neatly on top at either end.
    for x, tag in ((124, VIOLET), (142, GOLD)):
        lantern(a, x, 49, 15, 22)
    lantern(a, 17, 49, 15, 22)
    for x, y in ((106, 40), (34, 36), (150, 30)):
        a.spark(x, y, GLOW[3], 2)
        a.spark(x, y, GLOW[4], 1)

    a.save(path)


# ---------------------------------------------------------------- The Overstuffed Tome


def sheet(a, points, tone=0.0, curl=None):
    """A loose page."""
    page = poly(*points)
    a.part(page, PAGE, bevel=3, tone=tone + .1, outline=2)
    if curl:
        a.part(poly(*curl), PAGE, bevel=2, tone=-.14, outline=1, cast=False)
    return page


def tome(path):
    a = Art(156, 168, 13)

    # Pages bursting out of the back in a ragged crest.
    for points, tone in (([(108, 34), (112, 2), (126, 5), (128, 34)], -.12), ([(84, 34), (78, 2), (93, 1), (106, 30)], .0),
                         ([(56, 38), (40, 8), (54, 2), (80, 32)], -.06), ([(126, 36), (143, 4), (153, 13), (142, 44)], .02),
                         ([(34, 42), (10, 20), (20, 10), (54, 32)], -.1)):
        page = sheet(a, points, tone)
        (x0, y0), (x1, y1) = points[0], points[1]
        for t in (.45, .62, .79):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            a.line([(x + 2, y + 1), (x + 9, y - 1)], PAGE[1], 0, within=page)
    sheet(a, [(1, 30), (12, 24), (16, 36), (5, 41)], curl=[(12, 24), (14, 30), (8, 29)])

    burst, a.px = a.px, {}

    # Legs buckling under the weight.
    for knee, foot, tone in (((48, 148), (40, 156), 0), ((118, 148), (126, 156), -.08)):
        a.part(tube([(knee[0] + 6 if knee[0] < 80 else knee[0] - 6, 132), knee, foot], 8, 6), LEATHER, bevel=7,
               tone=tone - .1)
        a.part(oval(foot[0] - 5, foot[1] + 2, 13, 7, 2.6), WOOD, bevel=6, tone=tone - .02)

    # The spine, at the back.
    spine = poly((118, 18), (136, 14), (147, 22), (153, 48), (154, 96), (148, 122), (138, 134), (118, 132))
    a.part(spine, LEATHER, bevel=13, tone=-.02)

    # Back board of the lower cover, then the far too many pages, bulging out of it.
    under = poly((16, 116), (142, 113), (149, 128), (138, 139), (28, 139), (14, 129))
    a.part(under, LEATHER, bevel=7, tone=.04)
    block = poly((34, 52), (124, 36), (138, 48), (147, 66), (151, 86), (145, 104), (134, 117), (108, 123),
                 (60, 123), (30, 118), (18, 104), (13, 86), (17, 68), (26, 58))
    for i, y in enumerate(range(58, 118, 6)):
        left = min(x for x, py in block if py == y)
        right = max(x for x, py in block if py == y)
        a_len, b_len = (5, 8, 2, 7, 4, 9, 3, 6, 2, 7)[i], (3, 6, 8, 2, 7, 3, 6, 2, 5, 3)[i]
        block |= rect(max(4, left - a_len), y, left + 2, y + 3)
        block |= rect(right - 2, y + 2, min(155, right + b_len), y + 5)
    a.part(block, PAGE, bevel=18, tone=.1, fall=.24)
    for i, y in enumerate(range(57, 124, 5)):
        sag = 3 + i * .5
        points = [(2, y), (46, y + sag), (100, y + sag - 1), (156, y - 8)]
        a.line(points, PAGE[2] if i < 7 else PAGE[1], 0, within=block)
    for y, sag in ((68, 8), (87, 10), (105, 9)):
        points = [(2, y), (46, y + sag), (100, y + sag - 2), (156, y - 9)]
        a.line(points, PAGE[0], 0, within=block)
        a.line([(x, py + 1) for x, py in points], PAGE[1], 0, within=block)
        a.line([(x, py + 2) for x, py in points], PAGE[5] if y < 90 else PAGE[4], 0, within=block)

    # Pages working loose from the stack.
    sheet(a, [(6, 70), (28, 68), (29, 76), (9, 81)], curl=[(6, 70), (12, 72), (8, 76)])
    sheet(a, [(124, 80), (150, 70), (152, 78), (128, 90)], -.06, curl=[(150, 70), (145, 76), (152, 78)])
    sheet(a, [(134, 100), (153, 108), (147, 116), (128, 108)], -.14)

    # The dark between the upper cover and the pages is the mouth.
    mouth = poly((20, 52), (48, 48), (86, 45), (116, 40), (112, 55), (86, 64), (52, 68), (28, 70), (18, 63))
    a.ink(mouth, 2)
    for x, y in mouth:
        a.px[x, y] = MAW[0] if y < 58 else MAW[1] if y < 64 else MAW[2]
    for x in range(22, 106, 10):
        y = 52 - (x - 22) * 9 // 84
        tooth = poly((x, y - 2), (x + 9, y - 3), (x + 4, y + 10 + (x // 10) % 3 * 3))
        a.part(tooth, PAGE, bevel=3, outline=1, cast=False, tone=.14)
    for x in range(26, 90, 11):
        y = 69 - (x - 22) * 7 // 66
        tooth = poly((x, y + 2), (x + 10, y + 1), (x + 4, y - 9 - (x // 11) % 2 * 3))
        a.part(tooth, PAGE, bevel=3, outline=1, cast=False, tone=.02)

    # A ribbon marker lolls out like a tongue.
    ribbon = tube([(64, 60), (30, 66), (4, 66), (12, 96), (10, 106)], 4, 5.5, 140)
    ribbon -= poly((10, 101), (2, 115), (19, 115))
    a.part(ribbon, RIBBON, bevel=5, tone=.06)

    # The upper cover.
    lid = poly((10, 44), (24, 20), (42, 14), (132, 6), (144, 14), (146, 30), (140, 37), (112, 41), (50, 49), (15, 55))
    a.part(lid, LEATHER, bevel=10, tone=.06)
    lip = poly((12, 48), (50, 43), (112, 35), (144, 29), (140, 37), (112, 42), (50, 50), (15, 56))
    a.part(lip, LEATHER, bevel=4, tone=-.14, outline=1, cast=False)
    a.paint(rect(12, 0, 144, 60) & lip & {(x, y) for x, y in lip if (x, y - 1) not in lip}, LEATHER[5])
    for points in ([(34, 22), (70, 14), (128, 11)], [(128, 11), (139, 17), (139, 28)]):
        a.line(points, BRASS[2], 0, within=lid)
        a.line([(x, y + 1) for x, y in points], LEATHER[0], 0, within=lid)
    for corner in (poly((10, 45), (16, 33), (24, 47), (15, 55)), poly((132, 6), (144, 14), (146, 26), (133, 16))):
        a.part(corner, BRASS, bevel=4, tone=.08, outline=1, cast=False)

    # Bloodshot with the effort.
    for cx, cy, rx, ry, slope in ((49, 30, 12, 10, 1), (87, 25, 11, 9.5, -1)):
        eye = oval(cx, cy, rx, ry)
        cut = poly((cx - 16, cy - 16), (cx + 16, cy - 16), (cx + 16, cy - 4 - 4 * slope), (cx - 16, cy - 4 + 4 * slope))
        open_eye = eye - cut
        a.ink(open_eye, 2)
        a.paint(open_eye, GOLD[3])
        a.paint(oval(cx - 2, cy + 1, rx - 3, ry - 3) & open_eye, GOLD[4])
        a.paint(oval(cx - 4, cy + 2, 2.2, 5) & open_eye, INK)
        a.dots((255, 255, 246), (cx - 7, cy + 1), (cx - 6, cy + 1), (cx - 7, cy + 2))
        brow = tube([(cx - rx - 2, cy - 9 - 5 * slope), (cx + rx + 2, cy - 7 + 5 * slope)], 4, 4)
        a.part(brow, BRASS, bevel=4, outline=2, cast=False, tone=-.06)

    # A strap that has given up, snapped in the middle.
    upper = poly((108, 39), (122, 37), (127, 56), (125, 68), (121, 62), (118, 70), (115, 63), (111, 66), (111, 54))
    lower = poly((100, 124), (114, 123), (119, 100), (122, 88), (117, 94), (114, 86), (110, 93), (106, 89), (104, 102))
    for piece in (upper, lower):
        a.part(piece, WOOD, bevel=4, tone=.06)
    for points in ([(115, 40), (119, 52), (118, 62)], [(107, 121), (110, 106), (114, 92)]):
        for i, (x, y) in enumerate(curve(points, 8)):
            a.dots(IVORY[2], (round(x), round(y)))
    buckle = poly((100, 102), (120, 99), (123, 114), (103, 117))
    hole = poly((105, 106), (115, 104), (117, 110), (107, 112))
    a.part(buckle - hole, BRASS, bevel=4, tone=.1)
    a.line([(103, 109), (118, 107)], BRASS[4], 0)

    # Gold on the lower board.
    for corner in (poly((14, 126), (24, 127), (30, 139), (27, 139), (14, 129)),
                   poly((149, 126), (139, 127), (134, 139), (139, 139), (149, 129))):
        a.part(corner, BRASS, bevel=4, tone=.04, outline=1, cast=False)
    a.line([(36, 133), (80, 134), (128, 132)], BRASS[2], 0)

    # Two short arms try to hold it all in.
    for points, hand_x, hand_y, turn, tone in (
            ([(143, 92), (136, 124), (94, 114)], 89, 111, -8, -.04),
            ([(20, 96), (8, 124), (38, 114)], 43, 111, 14, .02)):
        a.part(tube(points, 7, 5.5), WOOD, bevel=6, tone=tone + .08)
        hand = oval(hand_x, hand_y, 9, 7.5, 2.3, turn)
        a.part(hand, WOOD, bevel=6, tone=.2)
        for i in (-6, 0, 6):
            a.part(tube([(hand_x + i, hand_y - 3), (hand_x + i - 1, hand_y - 10)], 3, 2.4), WOOD, bevel=3, tone=.24,
                   outline=1, cast=False)

    book = {(x, y + 12): color for (x, y), color in a.px.items()}
    a.px = burst
    a.px.update(book)
    a.save(path)


def tome_fallen(path):
    """One small neat book, riding in a saddlebag slung over the pass wall."""
    a = Art(156, 116, 17)

    # A dry stone wall with a flat cap to stand on.
    rows = [(68, 84, 22, 0), (83, 100, 26, 11), (99, 116, 24, 3)]
    for y0, y1, wide, shift in rows:
        x = 18 - shift
        while x < 144:
            w = wide + int(a.rng.uniform(-4, 6))
            x0, x1 = max(18, x), min(148, x + w)
            if x1 - x0 > 5:
                a.part(oval((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2 + .5, 3.6), STONE, bevel=7,
                       tone=a.rng.uniform(-.08, .06), cast=False)
            x += w + 1
    cap = poly((16, 63), (22, 61), (146, 61), (151, 64), (149, 71), (19, 72), (14, 68))
    a.part(cap, STONE, bevel=4, tone=.12)
    a.paint(rect(21, 61, 147, 63), STONE[5])
    for x in range(20, 96):
        drip = int(3 + 2.4 * math.sin(x * .55) + 1.6 * math.sin(x * 1.3))
        if x % 29 < 21:
            a.paint(rect(x, 61, x + 1, 61 + max(1, drip)), MOSS[2])
            a.paint(rect(x, 61, x + 1, 62), MOSS[3])

    # The strap across the cap joins the two pouches of the saddlebag.
    yoke = poly((72, 61), (108, 56), (132, 57), (134, 66), (108, 68), (94, 71), (76, 72))
    a.part(yoke, WOOD, bevel=4, tone=.02)
    a.line([(77, 68), (94, 67), (108, 63)], IVORY[2], 0, within=yoke)
    pouch = poly((68, 70), (92, 69), (94, 92), (89, 98), (73, 99), (66, 92))
    a.part(pouch, WOOD, bevel=10, tone=.0)
    a.part(poly((67, 70), (93, 69), (92, 80), (80, 85), (68, 81)), WOOD, bevel=4, tone=.14)
    a.part(rect(78, 80, 83, 89), BRASS, bevel=2, tone=.1, outline=1)

    # The book, tucked in with room to spare.
    book = poly((104, 36), (131, 32), (136, 66), (109, 70))
    a.part(book, LEATHER, bevel=4, tone=.14)
    a.part(poly((131, 33), (137, 35), (141, 66), (136, 66)), PAGE, bevel=2, tone=.1, outline=1, cast=False)
    for points in ([(108, 39), (128, 36), (132, 61)], [(108, 39), (112, 64)]):
        a.line(points, BRASS[3], 0, within=book)
    seal = poly((119, 42), (125, 48), (120, 54), (114, 49))
    a.ink(seal, 1)
    a.paint(seal, BRASS[3])
    a.paint(poly((119, 45), (122, 48), (119, 51), (117, 49)), GLOW[3])
    marker = poly((111, 36), (115, 35), (115, 22), (113, 25), (110, 23))
    a.ink(marker, 1)
    a.paint(marker, BLUE[3])

    bag = poly((96, 56), (144, 54), (148, 92), (142, 103), (126, 108), (108, 106), (98, 98), (94, 84))
    mouth = poly((98, 57), (143, 55), (139, 62), (121, 66), (101, 63))
    a.part(bag - poly((95, 40), (146, 40), (143, 54), (121, 60), (99, 56)), WOOD, bevel=14, tone=.1)
    a.line([(97, 57), (120, 64), (143, 56)], WOOD[5], 0)
    a.line([(99, 62), (121, 70), (142, 62)], WOOD[1], 0)
    for x, y in curve([(101, 66), (99, 100), (121, 103), (146, 98), (143, 65)], 26):
        a.dots(IVORY[2], (round(x), round(y)))
    flap = poly((100, 74), (141, 72), (139, 86), (121, 94), (102, 87))
    a.part(flap, WOOD, bevel=6, tone=.2)
    for x, y in curve([(103, 77), (104, 85), (121, 90), (137, 84), (138, 76)], 18):
        a.dots(IVORY[2], (round(x), round(y)))
    strap = rect(117, 82, 125, 100)
    a.part(strap, WOOD, bevel=3, tone=-.08, outline=1)
    a.part(rect(115, 89, 127, 98) - rect(118, 92, 124, 95), BRASS, bevel=3, tone=.14, outline=1, cast=False)

    # Flowers and grass at the foot of the wall.
    for x, y, color in ((24, 108, GOLD[3]), (33, 111, PINK[3]), (80, 110, BLUE[3]), (146, 106, GOLD[3]),
                        (89, 112, PINK[3])):
        a.line([(x, y), (x + 1, 115)], MOSS[2], 0)
        a.ink({(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)}, 1)
        a.dots(color, (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
        a.dots(GLOW[4], (x, y))
    for x in (12, 16, 20, 28, 76, 84, 94, 140, 150):
        blade = poly((x - 2, 115), (x + 1, 115), (x - 3 + (x % 7), 104 + x % 5))
        a.part(blade, MOSS, bevel=2, outline=1, cast=False, tone=.14)
    for x, y in ((146, 34), (92, 42), (138, 20)):
        a.spark(x, y, GLOW[3], 2)
        a.spark(x, y, GLOW[4], 1)

    a.save(path)


# ---------------------------------------------------------------- The Phantom Express


def wheel(a, cx, cy, r, tone=0.0):
    tyre = oval(cx, cy, r, r)
    inner = oval(cx, cy, r - 4.5, r - 4.5)
    a.part(tyre, GHOST, bevel=4, tone=tone + .02)
    a.paint(grow(inner, 1) - inner, INK)
    a.paint(inner, IRON[0])
    for spoke in range(8):
        angle = spoke * math.pi / 4 + .3
        a.line([(cx, cy), (cx + (r - 5) * math.cos(angle), cy + (r - 5) * math.sin(angle))], GHOST[3], 0, within=inner)
    hub = oval(cx, cy, max(2.5, r * .24), max(2.5, r * .24))
    a.part(hub, MIST, bevel=3, outline=1, cast=False, tone=.2)


def express(path):
    """A night train that only exists in an old timetable. The front of it is one roaring face."""
    a = Art(156, 168, 19)
    hull = [(26, 30, 62), (38, 50, 94), (52, 82, 126), (72, 122, 154), (112, 174, 184), (176, 228, 216)]
    fire = [(16, 70, 74), (30, 132, 104), (80, 204, 130), (176, 250, 170), (240, 255, 220)]

    # Smoke torn back over the roof: the only sign that it thinks it is moving.
    for cx, cy, rx, ry, tone in ((147, 25, 8, 6, -.16), (134, 21, 12, 9, -.1), (115, 24, 13, 10, -.04),
                                 (101, 15, 17, 12, .0), (80, 19, 12, 9, .02), (70, 11, 14, 10, .08)):
        a.part(oval(cx, cy, rx, ry) | oval(cx - rx * .5, cy + ry * .5, rx * .55, ry * .55), MIST, bevel=9,
               tone=tone, cast=False)
    a.fade(lambda x, y: max(0, (x - 122) / 40), rect(100, 0, 156, 40))

    # The cab, standing tall behind.
    a.part(rect(112, 44, 147, 108), hull, bevel=6, tone=-.06)
    a.part(poly((105, 43), (112, 32), (146, 31), (155, 41), (153, 47), (106, 47)), IRON, bevel=6, tone=.2)
    for x0 in (119, 134):
        window = poly((x0, 58), (x0 + 3, 53), (x0 + 8, 53), (x0 + 11, 58), (x0 + 11, 74), (x0, 74))
        a.ink(window, 3, BRASS[3])
        a.ink(window, 1)
        a.paint(window, fire[2])
        a.paint(window & rect(x0, 64, x0 + 12, 76), fire[3])
        a.paint(window & rect(x0 + 2, 68, x0 + 9, 72), fire[4])

    # Boiler, dome and whistle, running back from the face.
    boiler = poly((60, 44), (116, 50), (116, 98), (60, 108))
    a.part(boiler, hull, bevel=4, tone=.02, tube_y=(73, 30))
    for x in (90, 105):
        hoop = rect(x, 44, x + 5, 104) & boiler
        a.part(hoop, BRASS, bevel=2, tone=.0, tube_y=(73, 30), outline=1, cast=False)
    a.part(oval(99, 45, 9, 10), BRASS, bevel=8, tone=.06)
    a.part(rect(80, 34, 85, 48), IRON, bevel=2, tone=.3)
    a.part(oval(82.5, 33, 4.5, 3.5), BRASS, bevel=3, tone=.14)

    # Wheels under it, spoked and cold.
    for x, r in ((136, 17), (103, 20)):
        tyre, inner = oval(x, 112, r, r), oval(x, 112, r - 5, r - 5)
        a.part(tyre, hull, bevel=4, tone=.06)
        a.paint(grow(inner, 1) - inner, INK)
        a.paint(inner, IRON[0])
        for spoke in range(8):
            angle = spoke * math.pi / 4 + .3
            a.line([(x, 112), (x + (r - 6) * math.cos(angle), 112 + (r - 6) * math.sin(angle))], hull[4], 0,
                   within=inner)
        a.part(oval(x, 112, 4.5, 4.5), BRASS, bevel=3, tone=.14, outline=1, cast=False)
    a.part(tube([(103, 120), (136, 120)], 3.2), MIST, bevel=3, tone=.0)

    # Chimney, flared like a bell, coughing the first puff.
    a.part(oval(46, 7, 12, 8), MIST, bevel=8, tone=.14, cast=False)
    a.part(poly((27, 16), (55, 16), (49, 24), (48, 44), (34, 44), (33, 24)), IRON, bevel=8, tone=.28)
    a.part(poly((22, 10), (60, 10), (57, 19), (25, 19)), BRASS, bevel=4, tone=.02)
    a.paint(rect(29, 11, 54, 13), INK)
    a.paint(rect(34, 25, 48, 27), MIST[3])

    # The smokebox door is its face, and its face fills the front of the engine.
    rim = oval(48, 76, 43, 41)
    a.part(rim, hull, bevel=10, tone=.02)
    door = oval(46, 76, 34, 33)
    a.part(door, IRON, bevel=20, tone=.14, outline=2, cast=False)
    for spot in range(16):
        angle = spot * math.tau / 16 + .2
        x, y = round(47 + 38.5 * math.cos(angle)), round(76 + 36.5 * math.sin(angle))
        a.paint(rect(x, y, x + 2, y + 2), BRASS[3])
        a.dots(BRASS[4], (x, y))
        a.dots(INK, (x, y + 2), (x + 1, y + 2), (x + 2, y + 1))

    # Lamps for eyes, narrowed under iron brows.
    for side in (-1, 1):
        def m(x, y, side=side):
            return (46 + side * x, y)

        eye = poly(m(24, 55), m(5, 66), m(7, 73), m(15, 75), m(23, 68))
        a.tint(grow(eye, 5) & door, fire[2], .34)
        a.ink(eye, 3)
        a.paint(eye, fire[3])
        a.paint(eye & oval(46 + side * 13, 69, 6, 5), fire[4])
        a.paint(rect(46 + side * 11 - 1, 64, 46 + side * 11 + 2, 76) & eye, (12, 24, 40))
        brow = tube([m(28, 52), m(3, 65)], 3, 4)
        a.part(brow, hull, bevel=4, tone=.2, outline=2, cast=False)

    # The firebox hangs open: a furnace of green fire behind a row of iron fangs.
    mouth = poly((17, 82), (30, 87), (46, 84), (62, 87), (75, 82), (72, 96), (62, 106), (46, 110), (30, 106),
                 (20, 96))
    a.tint(grow(mouth, 4) - mouth, fire[2], .3)
    a.ink(mouth, 3)
    for x, y in mouth:
        d = math.hypot((x - 46) / 28, (y - 108) / 26)
        a.px[x, y] = fire[4] if d < .35 else fire[3] if d < .6 else fire[2] if d < .82 else fire[1] if d < 1 else fire[0]
    for x, long, lean in ((20, 10, 1), (29, 14, 1), (39, 9, 0), (48, 9, 0), (57, 14, -1), (66, 10, -1)):
        top = 84 if x in (20, 66) else 85
        a.part(poly((x, top), (x + 8, top), (x + 4 + lean, top + long)), PAGE, bevel=3, tone=.16, outline=1, cast=False)
    for x, long in ((27, 9), (37, 12), (50, 12), (60, 9)):
        a.part(poly((x, 108), (x + 8, 108), (x + 4, 108 - long)), PAGE, bevel=3, tone=.04, outline=1, cast=False)

    # Headlamp on its brow, and the beam it throws toward a platform that is gone.
    a.part(poly((35, 38), (39, 30), (55, 30), (59, 38), (58, 49), (36, 49)), BRASS, bevel=6, tone=.0)
    lens = oval(45, 40, 8, 8)
    a.ink(lens, 2)
    a.paint(lens, GLOW[2])
    a.paint(oval(44, 39, 6, 6), GLOW[3])
    a.paint(oval(43, 38, 3, 3), GLOW[4])
    a.tint(grow(lens, 6) - grow(lens, 2), GLOW[3], .34)
    for y0, y1 in ((27, 32), (40, 44), (53, 58)):
        ray = poly((33, 40 + (y0 - 40) // 4), (2, y0), (2, y1))
        for x, y in ray:
            if (x, y) not in a.px and (x + y) % 2 == 0 and x > 3:
                a.px[x, y] = GLOW[3]

    # Cowcatcher: iron blades raked forward.
    a.part(poly((14, 112), (80, 112), (86, 122), (10, 122)), BRASS, bevel=4, tone=-.04)
    for x in range(12, 80, 11):
        a.part(poly((x + 3, 122), (x + 12, 122), (x + 4, 140), (x - 3, 144)), hull, bevel=4, tone=.04, outline=2,
               cast=False)

    # No rails under it. It rides a bank of pale vapor that comes apart as you look.
    for cx, cy, rx, ry in ((28, 143, 24, 11), (66, 147, 28, 12), (106, 143, 30, 11), (136, 146, 20, 10)):
        bank = oval(cx, cy, rx, ry) - set(a.px)
        a.part(bank, MIST, bevel=8, tone=-.04, outline=1, cast=False)
    a.fade(lambda x, y: max(0, (y - 132) / 30), rect(0, 130, 156, 168))
    a.save(path)


def express_fallen(path):
    """A real platform, a real pair of rails, and a lamp that is lit."""
    a = Art(156, 116, 23)

    # Platform: brick face under a plank deck.
    face = rect(26, 69, 153, 98)
    a.ink(face, 2)
    a.paint(face, (40, 30, 56))
    for row, y in enumerate(range(70, 98, 7)):
        x = 26 - (row % 2) * 7
        while x < 153:
            brick = rect(max(27, x), y, min(152, x + 13), min(97, y + 6))
            if brick:
                a.part(brick, LEATHER, bevel=3, tone=-.02 + a.rng.uniform(-.1, .06) - row * .03, outline=0, cast=False)
            x += 14
    a.tint(rect(27, 69, 153, 74), (20, 10, 34), .45)
    deck = poly((22, 61), (153, 61), (155, 68), (20, 68))
    a.part(deck, WOOD, bevel=3, tone=.16)
    a.paint(rect(23, 61, 153, 63), WOOD[5])
    a.paint(rect(21, 66, 155, 68), IVORY[1], within=deck)
    for x in range(38, 150, 16):
        a.line([(x, 62), (x - 1, 67)], WOOD[1], 0)

    # Lamp post with a warm lantern head.
    a.tint(oval(130, 66, 30, 7) & deck, GLOW[3], .45)
    post = rect(127, 26, 133, 60) | poly((123, 61), (137, 61), (133, 54), (127, 54))
    a.part(post, IRON, bevel=3, tone=.22)
    a.part(rect(125, 42, 135, 45), BRASS, bevel=2, tone=.12, outline=1)
    for side in (-1, 1):
        scroll = tube([(130, 36), (130 + side * 12, 36), (130 + side * 9, 27)], 1.3)
        a.ink(scroll, 1)
        a.paint(scroll, IRON[4])
    cage = poly((121, 9), (139, 9), (137, 27), (123, 27))
    a.ink(cage, 2)
    for x, y in cage:
        d = math.hypot((x - 130) / 8, (y - 18) / 10)
        a.px[x, y] = GLOW[4] if d < .55 else GLOW[3] if d < .85 else GLOW[2] if d < 1.1 else GLOW[1]
    a.paint(rect(129, 9, 131, 27), BRASS[1])
    a.paint(oval(130, 19, 3, 4), GLOW[4])
    a.part(poly((117, 10), (125, 3), (135, 3), (143, 10)), BRASS, bevel=4, tone=.04)
    a.part(oval(130, 3, 2, 2), BRASS, bevel=2, tone=.14)
    a.part(rect(121, 27, 140, 30), BRASS, bevel=2, tone=.06)
    for x, y in oval(130, 18, 24, 17):
        if (x, y) not in a.px:
            d = math.hypot((x - 130) / 24, (y - 18) / 17)
            if d < .7 and (x + y) % 2 == 0:
                a.px[x, y] = GLOW[1]
            elif .7 <= d < 1 and x % 3 == 0 and (y + x // 3) % 3 == 0:
                a.px[x, y] = GLOW[1]

    # Ballast, sleepers and two good rails.
    for _ in range(330):
        x, y = a.rng.randrange(2, 154), a.rng.randrange(99, 114)
        r = a.rng.choice((1.2, 1.6, 2.2))
        stone = oval(x, y, r, r * .8)
        a.ink(stone, 1)
        a.paint(stone, a.rng.choice(STONE[1:4]))
        a.dots(STONE[4], (x - 1, y - 1))
    for x in range(5, 150, 18):
        sleeper = poly((x + 3, 100), (x + 11, 100), (x + 8, 115), (x - 2, 115))
        a.part(sleeper, WOOD, bevel=3, tone=-.02, outline=1, cast=False)
    for y, thick in ((100, 3), (109, 4)):
        rail = rect(1, y, 155, y + thick)
        a.ink(rail, 1)
        a.paint(rail, STONE[3])
        a.paint(rect(1, y, 155, y + 1), STONE[5])
        a.paint(rect(1, y + thick - 1, 155, y + thick), STONE[1])
        for x in range(14, 140, 37):
            a.paint(rect(x, y, x + 6, y + 1), (255, 252, 236))

    # A timetable that is up to date, under a clock that is going again. One line is ticked as the right train.
    # It stops short of the middle so the traveler standing on the deck does not cover the tick.
    for x0, foot in ((8, 101), (30, 62)):
        a.part(rect(x0, 54, x0 + 5, foot), IRON, bevel=2, tone=.24)
    a.part(poly((3, 99), (18, 99), (20, 105), (1, 105)), IRON, bevel=3, tone=.14)
    a.part(rect(2, 23, 43, 57), WOOD, bevel=4, tone=.14)
    a.part(rect(5, 26, 40, 54), PAGE, bevel=2, tone=.24, outline=1, cast=False)
    for row, y in enumerate((30, 36, 43, 49)):
        right = row == 1
        if right:
            a.paint(rect(6, y - 3, 39, y + 5), GREEN[4])
            a.line([(8, y), (10, y + 2), (14, y - 2)], GREEN[0], 1)
        else:
            a.paint(rect(8, y, 14, y + 2), IRON[1])
        a.paint(rect(17, y, 29 + (row * 5) % 7, y + 2), GREEN[0] if right else IRON[3])
    a.part(rect(18, 19, 27, 24), BRASS, bevel=2, tone=.06, outline=1)
    a.part(oval(22, 12, 10, 10), BRASS, bevel=5, tone=.08)
    a.paint(oval(22, 12, 7, 7), PAGE[5])
    for x, y in ((22, 6), (22, 18), (16, 12), (28, 12)):
        a.paint({(x, y)}, IRON[2])
    a.line([(22, 12), (22, 7)], IRON[0], 0)
    a.line([(22, 12), (26, 14)], IRON[0], 0)
    for x, y in ((47, 19), (41, 5), (5, 12)):
        a.spark(x, y, GLOW[3], 2)

    # A satchel left waiting for the right train.
    case = poly((134, 48), (150, 48), (151, 60), (133, 60))
    a.ink(tube([(138, 48), (142, 41), (146, 48)], 1), 1)
    a.paint(tube([(138, 48), (142, 41), (146, 48)], 1), BRASS[3])
    a.part(case, GREEN, bevel=4, tone=.0)
    a.paint(rect(137, 48, 139, 61), BRASS[3])
    a.paint(rect(146, 48, 148, 61), BRASS[3])

    a.save(path)


# ---------------------------------------------------------------- The Silent Collapse


def painted_bird(a, cx, cy, facing, ramp, grey_from=None, scale=1.0, angle=0):
    """The one shape the knot wants every bird to be. grey_from drains the side nearest the knot."""

    def pts(*points):
        placed = [(cx + facing * x * scale, cy + y * scale) for x, y in points]
        return turned(placed, cx, cy, angle * facing)

    tail = poly(*pts((-5, -1), (-17, 1), (-14, 4), (-18, 7), (-13, 7), (-13, 10), (-4, 5)))
    body = oval(cx, cy, 9 * scale, 6.5 * scale, 2, -24 * facing + angle * facing)
    hx, hy = pts((7, -5))[0]
    head = oval(hx, hy, 5.8 * scale, 5.6 * scale)
    beak = poly(*pts((11, -9), (19, -4), (11, -2)))
    wing = poly(*pts((3, -2), (1, -11), (-3, -18), (-9, -16), (-12, -11), (-9, -9), (-11, -5), (-4, 2)))
    everything = tail | body | head | beak | wing
    a.ink(everything, 2)
    a.part(tail, ramp, bevel=3, tone=-.06, outline=0, cast=False)
    a.part(body | head, ramp, bevel=7, tone=.08, outline=0, cast=False)
    a.part(beak, ramp if ramp is ASH else GOLD, bevel=3, tone=.14, outline=1, cast=False)
    a.part(wing, ramp, bevel=4, tone=.02, outline=1, cast=False)
    for tip in ((-6, -14), (-9, -10), (-10, -5)):
        a.line(pts((-1, -3), tip), ramp[1], 0, within=wing)
    belly = oval(*pts((2, 3))[0], 4.5 * scale, 2.6 * scale, 2, -24 * facing) & body
    a.paint(belly, ramp[4])
    ex, ey = pts((8, -6))[0]
    a.paint(oval(ex, ey, 2.2 * scale, 2.2 * scale), IVORY[4])
    a.paint(oval(ex + facing * .4, ey, 1.3 * scale, 1.3 * scale), INK)
    if grey_from is not None:
        for x, y in everything:
            jag = 2 * math.sin(y * .9) + ((x + y) % 2)
            if (grey_from - x) * facing + jag > 0 and a.px[x, y] != INK:
                lum = sum(a.px[x, y]) / 3
                a.px[x, y] = GREY[max(1, min(5, int(lum / 40)))]


def collapse(path):
    """A vast grey bird with one unblinking eye. Its beak is stitched shut, and every bird it holds is the same."""
    a = Art(156, 168, 29)

    def plume(points, tone):
        a.part(poly(*points), GREY, bevel=7, tone=tone)

    def quills(starts, color=GREY[1]):
        for stem in starts:
            a.line(stem, color, 0, within=set(a.px))

    # Both wings raised, ragged at the ends, so it fills the sky.
    plume([(62, 74), (44, 40), (20, 6), (27, 27), (8, 20), (21, 40), (4, 40), (22, 55), (8, 60), (27, 68),
           (18, 77), (38, 82), (52, 96)], -.08)
    quills(([(58, 72), (40, 46), (24, 16)], [(54, 78), (34, 58), (12, 26)], [(50, 82), (30, 66), (10, 43)],
            [(48, 88), (32, 76), (14, 61)]))
    plume([(94, 68), (114, 36), (140, 4), (136, 27), (153, 17), (142, 40), (155, 42), (141, 58), (153, 67),
           (136, 74), (148, 88), (130, 90), (139, 106), (116, 106), (100, 112)], .0)
    quills(([(98, 72), (118, 42), (136, 14)], [(102, 78), (128, 52), (149, 24)], [(106, 84), (130, 68), (151, 46)],
            [(108, 92), (132, 82), (149, 70)], [(108, 100), (126, 96), (143, 87)]))

    for points, tone in ((((54, 90), (40, 58), (24, 40), (33, 56), (19, 51), (34, 68), (26, 70), (44, 80),
                          (36, 85), (56, 100)), .06),
                         (((100, 74), (118, 50), (134, 32), (129, 52), (146, 44), (132, 64), (146, 64),
                          (126, 78), (136, 86), (104, 100)), .12)):
        a.part(poly(*points), GREY, bevel=5, tone=tone, outline=1)

    # Tail, legs and a heavy hunched body.
    for points in ([(94, 128), (118, 146), (126, 167), (110, 158), (106, 167), (92, 150), (80, 140)],
                   [(78, 136), (92, 152), (88, 167), (80, 156), (72, 165), (68, 142)]):
        a.part(poly(*points), GREY, bevel=4, tone=-.12)
    body = oval(84, 104, 34, 40, 2.2, -18)
    a.part(body, GREY, bevel=26, tone=-.02)
    for row, y in enumerate(range(88, 140, 9)):
        for x in range(56 + (row % 2) * 6, 118, 12):
            a.line([(x, y), (x + 5, y + 6), (x + 10, y)], GREY[1], 0, within=body)
            a.line([(x, y - 1), (x + 5, y + 5), (x + 10, y - 1)], GREY[3], 0, within=body)

    # The head, thrust forward, with two torn ear tufts.
    for tuft in (((44, 46), (32, 14), (48, 28), (50, 18), (66, 38)),
                 ((76, 34), (102, 10), (96, 26), (108, 24), (96, 50))):
        a.part(poly(*tuft), GREY, bevel=4, tone=.02)
    head = oval(68, 58, 33, 30, 2.3)
    a.part(head, GREY, bevel=20, tone=.06)
    disc = oval(61, 57, 23, 22)
    a.part(disc, ASH, bevel=10, tone=-.12, outline=0, cast=False)
    for spoke in range(14):
        angle = spoke * math.tau / 14
        a.line([(62 + 19 * math.cos(angle), 57 + 18 * math.sin(angle)),
                (62 + 24 * math.cos(angle), 57 + 23 * math.sin(angle))], ASH[1], 0, within=disc)

    # One enormous eye, with a heavy lid pulled down toward the beak.
    socket = oval(62, 56, 17, 16)
    a.ink(socket, 2)
    a.paint(socket, (16, 12, 30))
    a.paint(oval(60, 57, 13, 13), (178, 176, 196))
    a.paint(oval(60, 57, 11, 11), (232, 232, 242))
    a.paint(oval(60, 57, 7, 7), (255, 255, 255))
    a.paint(oval(59, 58, 4.2, 4.2), (16, 12, 30))
    a.paint(oval(59, 58, 1.2, 1.2), (200, 190, 230))
    lid = poly((39, 36), (86, 36), (86, 42), (72, 47), (52, 54), (43, 57), (39, 52)) & grow(socket, 3)
    a.part(lid, GREY, bevel=5, tone=.0, outline=1, cast=False)
    a.line([(43, 56), (52, 53), (72, 46), (82, 42)], INK, 1)
    brow = poly((35, 50), (52, 40), (68, 40), (88, 26), (86, 38), (70, 49), (54, 49), (40, 56))
    a.part(brow, GREY, bevel=5, tone=.16)

    # The beak, long and hooked, stitched shut.
    horn = [(62, 52, 74), (104, 92, 108), (150, 136, 140), (194, 180, 170), (232, 220, 202)]
    claw = horn[:4]
    beak = poly((50, 68), (68, 66), (77, 75), (70, 88), (56, 93), (45, 100), (36, 112), (31, 119), (30, 104),
                (31, 92), (37, 80), (43, 72))
    a.part(beak, horn, bevel=9, tone=.04)
    mouth = [(71, 78), (56, 80), (45, 86), (37, 96), (33, 108)]
    for start_point, end_point in zip(mouth, mouth[1:]):
        a.line([start_point, end_point], INK, 1, within=beak)
    a.paint(oval(55, 72, 2.4, 1.4, 2, -20), horn[0])
    thread = (170, 44, 58)
    for x, y in ((64, 80), (53, 83), (44, 89), (37, 99)):
        for x0, y0, x1, y1 in ((x - 4, y - 5, x + 3, y + 5), (x + 4, y - 4, x - 3, y + 4)):
            a.line([(x0, y0), (x1, y1)], INK, 1)
            a.line([(x0, y0), (x1, y1)], thread, 0)
        a.dots((244, 128, 108), (x, y), (x - 1, y - 1))

    # Claws locked on a knot of cords.
    for foot in (66, 100):
        a.part(tube([(foot, 134), (foot - 3, 147)], 5, 3.5), claw, bevel=4, tone=-.04)
        for dx, dy in ((-13, 10), (-3, 13), (8, 10)):
            a.part(tube([(foot - 3, 146), (foot - 3 + dx, 144), (foot - 3 + dx, 146 + dy)], 3, .8), claw, bevel=3,
                   tone=.06, outline=1)

    # What it has already taken: the same grey bird, over and over. One still has its color, for now.
    clones = ((20, 106), (138, 98), (26, 128), (132, 120), (141, 144), (20, 152))
    for x, y in clones:
        end = (64, 140) if x < 80 else (100, 140)
        a.line([(x, y + 3), ((x + end[0]) / 2, max(y, 128) + 12), end], INK, 1)
        a.line([(x, y + 3), ((x + end[0]) / 2, max(y, 128) + 12), end], GREY[3], 0)
    a.line([(16, 92), (44, 112), (64, 140)], INK, 1)
    a.line([(16, 92), (44, 112), (64, 140)], RED[3], 0)
    for x, y in clones:
        painted_bird(a, x, y, -1, ASH, scale=.86)
    painted_bird(a, 17, 82, -1, RED, grey_from=21, scale=1.05, angle=14)

    # Its color leaks toward the eye and goes out on the way.
    for x, y, r, t in ((30, 72, 2.8, 0), (36, 66, 2.3, .15), (41, 61, 1.8, .5), (46, 58, 1.4, .85)):
        fleck = oval(x, y, r, r)
        a.ink(fleck, 1)
        a.paint(fleck, mix(RED[3], GREY[4], t))
    a.save(path)


def collapse_fallen(path):
    """Different birds, different perches."""
    a = Art(156, 116, 31)

    # An old stump, grown back into leaf.
    for points, r0, r1 in (([(60, 86), (34, 88), (26, 56), (3, 58)], 6, 2.5),
                           ([(78, 82), (104, 82), (98, 46), (152, 46)], 6, 2.5),
                           ([(80, 100), (100, 96), (118, 92), (152, 88)], 5.5, 2.2),
                           ([(56, 104), (38, 100), (30, 92), (8, 94)], 4.5, 2)):
        a.part(tube(points, r0, r1, 120), WOOD, bevel=5, tone=.02)
    trunk = poly((46, 64), (88, 64), (85, 88), (90, 102), (108, 115), (88, 115), (76, 108), (66, 115), (48, 115),
                 (30, 115), (46, 102), (50, 86))
    a.part(trunk, WOOD, bevel=12, tone=.0)
    for points in ([(55, 68), (58, 86), (52, 108)], [(66, 68), (63, 88), (68, 104)], [(77, 68), (76, 90), (86, 110)]):
        a.line(points, WOOD[1], 0, within=trunk)
        a.line([(x + 1, y) for x, y in points], WOOD[4], 0, within=trunk)
    cut = oval(67, 63.5, 23, 4.2, 2.8)
    a.part(cut, WOOD, bevel=2, tone=.3, outline=2)
    a.paint(cut, IVORY[2])
    a.paint(oval(67, 63.5, 15, 2.4) - oval(67, 63.5, 13, 1.4), WOOD[4])
    a.paint(oval(67, 63.5, 7, 1.2), WOOD[4])
    a.paint({(x, y) for x, y in cut if (x, y - 1) not in cut}, IVORY[3])

    def leaf(x, y, turn, tone=.12):
        blade = oval(x, y, 4.4, 2.4, 1.7, turn)
        a.part(blade, GREEN, bevel=3, tone=tone - .08, outline=1, cast=False)

    for x, y, turn in ((5, 52, -40), (10, 63, 30), (20, 60, -60), (149, 40, -30), (143, 52, 40), (106, 56, -50),
                       (150, 82, -35), (138, 95, 35), (10, 89, -30), (16, 99, 40), (46, 71, -20), (90, 74, 30),
                       (96, 62, -60), (27, 71, 45), (120, 98, 40)):
        leaf(x, y, turn)

    def bird(body, ramp):
        a.part(body, ramp, bevel=9, tone=.1)

    def eye(x, y, big=False):
        if big:
            a.paint(oval(x, y, 3.6, 3.6), IVORY[4])
            a.paint(oval(x - .6, y, 2, 2), INK)
            a.dots(IVORY[4], (x - 1, y - 1))
        else:
            a.paint(oval(x, y, 1.8, 1.8), INK)
            a.dots(IVORY[4], (x - 1, y - 1))

    def legs(x, y, gap=5, tall=4):
        for dx in (0, gap):
            a.ink(rect(x + dx, y, x + dx + 1, y + tall), 1)
            a.paint(rect(x + dx, y, x + dx + 1, y + tall), GOLD[1])
            a.dots(GOLD[2], (x + dx - 1, y + tall - 1), (x + dx + 1, y + tall - 1))

    # Red, with a tall crest, up on its own twig.
    a.part(tube([(46, 66), (36, 48), (12, 44)], 3, 1.5), WOOD, bevel=3, tone=.06)
    legs(22, 40, 5, 4)
    a.part(poly((30, 29), (46, 40), (41, 44), (27, 37)), RED, bevel=4, tone=-.08)
    bird(oval(25, 32, 9, 9) | oval(20, 24, 7.5, 7), RED)
    a.part(poly((17, 20), (31, 7), (26, 20)), RED, bevel=4, tone=.08, outline=1, cast=False)
    a.part(oval(29, 33, 6, 4.5, 2, 30), RED, bevel=4, tone=-.14, outline=1, cast=False)
    a.part(poly((14, 23), (5, 27), (14, 30)), GOLD, bevel=3, tone=.14, outline=1, cast=False)
    a.paint(oval(17, 25, 3.6, 3.2), RED[0])
    eye(18, 24)

    # Blue, slim, with a long forked tail.
    legs(120, 45, 5, 4)
    a.part(poly((128, 37), (151, 22), (147, 33), (152, 34), (130, 45)), BLUE, bevel=4, tone=-.04)
    body = oval(121, 37, 12, 8, 2, 24) | oval(112, 29, 7, 6.5)
    bird(body, BLUE)
    a.paint(oval(116, 40, 7, 4, 2, 24) & body, IVORY[3])
    a.part(poly((117, 34), (135, 31), (130, 41)), BLUE, bevel=4, tone=-.06, outline=1, cast=False)
    a.part(poly((106, 27), (99, 30), (106, 32)), IRON, bevel=2, tone=.2, outline=1, cast=False)
    eye(110, 28)

    # Gold, round and small.
    legs(127, 84, 6, 5)
    body = oval(131, 76, 12, 11)
    bird(body, GOLD)
    for x, y in ((130, 64), (133, 63)):
        a.line([(131, 67), (x, y - 1)], INK, 1)
    a.paint(oval(128, 80, 7, 5) & body, GOLD[4])
    a.part(oval(137, 78, 6, 5, 2, -25), GOLD, bevel=4, tone=-.14, outline=1, cast=False)
    a.part(poly((121, 72), (114, 76), (121, 79)), RED, bevel=3, tone=.14, outline=1, cast=False)
    eye(125, 72)

    # Green, with a hooked beak and a long tail.
    legs(22, 89, 6, 5)
    a.part(poly((28, 80), (36, 86), (44, 112), (37, 110), (25, 89)), GREEN, bevel=4, tone=-.1)
    body = oval(25, 80, 9, 12, 2, -20) | oval(21, 70, 8, 7.5)
    bird(body, GREEN)
    a.paint(oval(21, 71, 4.6, 4.2), IVORY[3])
    a.part(oval(29, 83, 5.5, 9, 2, -20), BLUE, bevel=4, tone=-.02, outline=1, cast=False)
    beak = poly((15, 66), (8, 68), (6, 74), (8, 79), (11, 74), (16, 74))
    a.part(beak, GOLD, bevel=4, tone=.0, outline=1, cast=False)
    a.part(poly((21, 62), (30, 58), (26, 67)), RED, bevel=3, tone=.1, outline=1, cast=False)
    eye(20, 70)

    # A violet owl, on the low root.
    body = oval(101, 95, 11, 13, 2.3)
    a.part(poly((91, 87), (90, 75), (99, 83)) | poly((111, 87), (112, 75), (103, 83)), VIOLET, bevel=3, tone=.0)
    bird(body, VIOLET)
    belly = oval(101, 101, 7, 6) & body
    a.paint(belly, IVORY[2])
    for x, y in ((98, 99), (102, 101), (105, 98), (100, 104)):
        a.dots(VIOLET[2], (x, y), (x + 1, y + 1), (x + 2, y))
    for x in (96, 106):
        eye(x, 89, True)
    a.part(poly((99, 92), (103, 92), (101, 97)), GOLD, bevel=2, tone=.14, outline=1, cast=False)
    for x in (96, 105):
        a.dots(GOLD[3], (x, 108), (x + 1, 108), (x - 1, 109), (x + 2, 109))

    # Grass, petals and each bird's own note.
    for x in (33, 38, 70, 94, 112, 118):
        a.part(poly((x - 2, 115), (x + 1, 115), (x - 3 + (x % 7), 105 + x % 5)), MOSS, bevel=2, outline=1, cast=False,
               tone=.14)
    for x, y, color in ((43, 14, RED), (100, 15, BLUE), (144, 62, GOLD), (6, 105, GREEN), (118, 101, VIOLET)):
        note = oval(x, y + 6, 2.8, 2.2, 2, -20) | rect(x + 2, y - 2, x + 4, y + 6) | poly((x + 4, y - 2), (x + 7, y + 2),
                                                                                         (x + 4, y + 1))
        a.ink(note, 1)
        a.paint(note, color[3])

    a.save(path)


DRAWINGS = {
    "memory-devourer": devourer,
    "memory-devourer-fallen": devourer_fallen,
    "tome": tome,
    "tome-fallen": tome_fallen,
    "phantom-express": express,
    "phantom-express-fallen": express_fallen,
    "collapse": collapse,
    "collapse-fallen": collapse_fallen,
}


if __name__ == "__main__":
    out = Path(sys.argv[1]) / "foes"
    out.mkdir(parents=True, exist_ok=True)
    for key, draw in DRAWINGS.items():
        draw(out / (key + ".webp"))
