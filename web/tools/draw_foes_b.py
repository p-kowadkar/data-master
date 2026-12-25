"""Draw three region bosses, and what is left once each is beaten, as pixel art.

The Endless Oath becomes a sealed scroll, The Ink Flood a mended press and The False
Prophet a mask laid beside the ledger. Run from web/: python tools/draw_foes_b.py src/art
"""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from draw_giant import INK, STONE, Canvas

PARCH = [(96, 62, 66), (138, 96, 76), (178, 136, 94), (214, 178, 122), (239, 212, 156), (253, 240, 204)]
WOOD = [(48, 26, 38), (78, 42, 44), (112, 64, 48), (150, 92, 56), (190, 132, 74), (224, 174, 102)]
GOLD = [(104, 56, 44), (160, 98, 42), (214, 148, 46), (246, 190, 66), (255, 222, 112), (255, 248, 200)]
WAX = [(78, 18, 40), (124, 28, 48), (172, 42, 52), (212, 66, 60), (244, 118, 92)]
IRON = [(32, 30, 52), (54, 56, 82), (84, 90, 118), (126, 136, 164), (184, 192, 214), (228, 234, 244)]
BLACK = [(16, 12, 30), (30, 22, 52), (46, 34, 78), (68, 52, 112), (104, 86, 160), (164, 150, 222)]
ROBE = [(46, 14, 46), (74, 20, 58), (112, 30, 66), (154, 44, 70), (194, 68, 76), (232, 112, 92)]
NIGHT = [(30, 28, 68), (44, 44, 96), (62, 66, 126), (88, 98, 158), (128, 142, 194)]
GLOVE = [(108, 100, 142), (158, 150, 188), (204, 198, 222), (236, 232, 244), (255, 253, 255)]
GREEN = [(30, 84, 68), (58, 138, 90), (126, 200, 116)]
VOID = (13, 8, 24)
SCRIPT = (104, 66, 70)


def spline(points, steps=40):
    """A smooth line through every control point, as a list of (x, y)."""
    pts = [points[0], *points, points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            out.append(tuple(.5 * (2 * p1[k] + (p2[k] - p0[k]) * t
                                   + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                   + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
    out.append(points[-1])
    return out


def along(values, t):
    """Read a list of evenly spaced values at t from 0 to 1."""
    s = t * (len(values) - 1)
    i = min(int(s), len(values) - 2)
    return values[i] + (values[i + 1] - values[i]) * (s - i)


class Art(Canvas):
    def clip(self, mask):
        return {(x, y) for x, y in mask if 0 <= x < self.w and 0 <= y < self.h}

    def poly(self, points):
        image = Image.new("L", (self.w, self.h))
        ImageDraw.Draw(image).polygon(points, fill=255, outline=255)
        data = image.load()
        return {(x, y) for y in range(self.h) for x in range(self.w) if data[x, y]}

    def oval(self, cx, cy, rx, ry, turn=0.0):
        c, s = math.cos(turn), math.sin(turn)
        r = int(max(rx, ry)) + 2
        out = set()
        for y in range(int(cy) - r, int(cy) + r + 1):
            for x in range(int(cx) - r, int(cx) + r + 1):
                u, v = (x - cx) * c + (y - cy) * s, (y - cy) * c - (x - cx) * s
                if (u / (rx + .35)) ** 2 + (v / (ry + .35)) ** 2 <= 1:
                    out.add((x, y))
        return self.clip(out)

    def stroke(self, points, radii):
        line = spline(points)
        out = set()
        for i, (cx, cy) in enumerate(line):
            r = along(radii, i / (len(line) - 1))
            for y in range(int(cy - r - 1), int(cy + r + 2)):
                for x in range(int(cx - r - 1), int(cx + r + 2)):
                    if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + .3:
                        out.add((x, y))
        return self.clip(out)

    def outline(self, mask, width=2, color=INK):
        for x, y in mask:
            if (x + 1, y) in mask and (x - 1, y) in mask and (x, y + 1) in mask and (x, y - 1) in mask:
                continue
            for dx in range(-width, width + 1):
                for dy in range(-width, width + 1):
                    if abs(dx) + abs(dy) <= width and (x + dx, y + dy) not in mask:
                        self.px[x + dx, y + dy] = color

    def paint(self, mask, ramp, base=.52, gain=.42, reach=10, line=2, flat=None):
        """Outline a shape, then light it from the upper left in flat bands."""
        if line:
            self.outline(mask, line)
        for x, y in mask:
            if flat:
                self.px[x, y] = flat
                continue
            near, far = 1, 1
            while near < reach and (x - near, y - near) in mask:
                near += 1
            while far < reach and (x + far, y + far) in mask:
                far += 1
            level = base + gain * (far - near) / (far + near) * min(1, (far + near) / 6)
            self.px[x, y] = ramp[max(0, min(len(ramp) - 1, int(level * len(ramp))))]

    def fill(self, mask, color):
        for point in mask:
            self.px[point] = color

    def line(self, points, color, width=1, clip=None):
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            steps = int(max(abs(x1 - x0), abs(y1 - y0), 1))
            for i in range(steps + 1):
                x, y = round(x0 + (x1 - x0) * i / steps), round(y0 + (y1 - y0) * i / steps)
                for dx in range(width):
                    for dy in range(width):
                        if clip is None or (x + dx, y + dy) in clip:
                            self.px[x + dx, y + dy] = color

    def curve(self, points, color, width=1, clip=None):
        self.line(spline(points), color, width, clip)

    def writing(self, rows, mask, color=SCRIPT, slope=0.0, margin=3):
        """Rows of broken dashes that read as handwriting without being letters."""
        core = {(x, y) for x, y in mask
                if all((x + dx, y + dy) in mask for dx, dy in ((margin, 0), (-margin, 0), (0, margin - 1), (0, 1 - margin)))}
        for row, (x0, x1, y) in enumerate(rows):
            x = x0 + (row * 3) % 4
            while x < x1:
                n = self.rng.randint(2, 6)
                for i in range(x, min(x + n, x1)):
                    p = (i, round(y + (i - x0) * slope))
                    if p in core:
                        self.px[p] = color
                x += n + 2

    def glow(self, mask, color, spread=3, strength=.55):
        """Warm the pixels already painted around a light source."""
        done = set(mask)
        edge = set(mask)
        for ring in range(spread):
            edge = {(x + dx, y + dy) for x, y in edge for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))} - done
            done |= edge
            k = strength * (1 - ring / spread)
            for p in edge:
                if p in self.px:
                    self.px[p] = tuple(int(a + (b - a) * k) for a, b in zip(self.px[p], color))

    def coin(self, cx, cy, r, turn=0.0, flat=1.0):
        face = self.oval(cx, cy, r * flat, r, turn)
        self.paint(face, GOLD[1:5], base=.62, gain=.5, reach=5, line=1)
        if r >= 4 and flat > .6:
            rim = self.oval(cx, cy, max(1, r * flat - 2), r - 2, turn)
            self.fill(rim, GOLD[2])
            self.fill(self.oval(cx - .5, cy - .5, max(1, r * flat - 3), r - 3, turn), GOLD[4])
        self.px[round(cx - r * flat * .45), round(cy - r * .45)] = GOLD[5]

    def sparkle(self, x, y, color=(255, 248, 200), size=2):
        for i in range(-size, size + 1):
            self.px[x + i, y] = color
            self.px[x, y + i] = color
        self.px[x, y] = (255, 255, 255)

    def roll(self, x0, y0, x1, y1, r, ramp=PARCH):
        """A cylinder of rolled paper from one end to the other, lit along its top."""
        dx, dy = x1 - x0, y1 - y0
        length = math.hypot(dx, dy)
        ux, uy = dx / length, dy / length
        corner = [(x0 - uy * r, y0 + ux * r), (x1 - uy * r, y1 + ux * r), (x1 + uy * r, y1 - ux * r), (x0 + uy * r, y0 - ux * r)]
        mask = self.poly(corner) | self.oval(x0, y0, r * .45, r, math.atan2(uy, ux)) | self.oval(x1, y1, r * .45, r, math.atan2(uy, ux))
        self.outline(mask, 2)
        for x, y in mask:
            v = ((y - y0) * ux - (x - x0) * uy) / r
            level = .96 - .40 * (v + 1) if v > -.55 else .66 + .3 * (v + 1)
            self.px[x, y] = ramp[max(0, min(len(ramp) - 1, int(level * len(ramp))))]
        return mask

    def spiral(self, cx, cy, rx, ry, turn=0.0, ramp=PARCH):
        """The end of a roll: the paper seen winding in on itself."""
        face = self.oval(cx, cy, rx, ry, turn)
        self.paint(face, ramp, base=.72, gain=.3, reach=6, line=1)
        c, s = math.cos(turn), math.sin(turn)
        points = []
        for i in range(90):
            k = 1 - i / 100
            a = i / 90 * math.pi * 5
            u, v = math.cos(a) * rx * k * .82, math.sin(a) * ry * k * .82
            points.append((cx + u * c - v * s, cy + u * s + v * c))
        self.line(points, ramp[1], 1, clip=face)


# ---------------------------------------------------------------- The Endless Oath

def ribbon(c, points, width, twists, phase=0.0):
    """A paper streamer that turns over as it flies, showing its darker back."""
    path = spline(points, 60)
    last = len(path) - 1
    normals, halves, fronts = [], [], []
    for i, (x, y) in enumerate(path):
        t = i / last
        ax, ay = path[max(0, i - 3)]
        bx, by = path[min(last, i + 3)]
        d = math.hypot(bx - ax, by - ay) or 1
        normals.append((-(by - ay) / d, (bx - ax) / d))
        turn = math.cos(math.pi * twists * t + phase)
        halves.append(along(width, t) * (.42 + .58 * abs(turn) ** .7))
        fronts.append(turn >= 0)
    spans, start = [], 0
    for i in range(1, last + 2):
        if i <= last and fronts[i] == fronts[start]:
            continue
        stop = min(i + 1, last + 1)
        left = [(path[j][0] + normals[j][0] * halves[j], path[j][1] + normals[j][1] * halves[j]) for j in range(start, stop)]
        right = [(path[j][0] - normals[j][0] * halves[j], path[j][1] - normals[j][1] * halves[j]) for j in range(start, stop)]
        spans.append((start, stop, c.poly(left + right[::-1])))
        start = i
    # One heavy outline round the whole streamer, a thin one at each fold.
    c.outline(set().union(*(mask for _, _, mask in spans)), 2)
    for start, stop, mask in spans:
        front = fronts[start]
        c.paint(mask, PARCH[2:] if front else PARCH[0:4], base=.66 if front else .5, gain=.34, reach=7, line=1)
        for offset in (-.48, .04, .54) if front else (-.3, .34):
            run, on = 0, True
            for j in range(start + 6, stop - 6):
                run -= math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1])
                if run <= 0:
                    on = not on
                    run = c.rng.uniform(3, 7) if on else 2.2
                if on and halves[j] > 5:
                    p = (round(path[j][0] + normals[j][0] * halves[j] * offset),
                         round(path[j][1] + normals[j][1] * halves[j] * offset))
                    if p in mask:
                        c.px[p] = SCRIPT if front else PARCH[0]


def oath(path):
    c = Art(156, 168, 23)

    # The sheet trails away below in a curling tail.
    tail = c.stroke([(96, 112), (101, 136), (115, 151), (133, 150), (141, 138), (134, 130), (127, 137)], [17, 12, 8, 6, 5, 4, 2])
    c.paint(tail, PARCH[:4], base=.55, gain=.45)
    c.curve([(98, 116), (103, 135), (116, 147), (130, 148), (137, 141)], PARCH[0], clip=tail)

    # Far arm, a torn strip raised high.
    arm = c.stroke([(108, 82), (130, 84), (141, 70), (139, 54)], [10, 7.5, 6, 5])
    c.paint(arm, PARCH[1:5], base=.52, gain=.4)
    for points in ([(137, 55), (129, 50), (126, 41), (130, 36)], [(138, 52), (136, 40), (137, 31), (142, 29)],
                   [(141, 52), (146, 43), (149, 36), (153, 37)], [(142, 57), (149, 54), (152, 60)]):
        c.paint(c.stroke(points, [3.6, 2.8, 1.2]), PARCH[2:], base=.6, gain=.4, reach=5, line=1)
    c.paint(c.oval(139.5, 55, 4.5, 4.5), PARCH[2:], base=.55, gain=.45, reach=5, line=0)
    c.writing([(128, 146, 66), (126, 144, 71), (122, 140, 80)], arm, margin=2)

    body = c.poly([(58, 64), (118, 60), (130, 82), (121, 100), (127, 122), (113, 119), (112, 136), (101, 127),
                   (94, 145), (88, 126), (76, 135), (75, 117), (63, 118), (68, 99), (54, 84)])
    c.paint(body, PARCH[1:], base=.55, gain=.44, reach=18)
    for fold in ([(112, 72), (108, 96), (112, 122)], [(66, 82), (80, 104), (78, 128)], [(96, 92), (93, 112), (96, 140)]):
        c.curve(fold, PARCH[2], 2, clip=body)
    c.writing([(62, 122, y) for y in range(79, 130, 6)], body, slope=-.05)

    # Hood: the sheet folds over an empty dark where a face should be.
    hood = c.poly([(62, 22), (116, 16), (123, 34), (129, 56), (125, 74), (110, 70), (101, 82), (90, 76),
                   (79, 84), (66, 76), (53, 70), (54, 46), (58, 32)])
    c.paint(hood, PARCH[1:], base=.56, gain=.46, reach=16)
    c.curve([(116, 24), (118, 48), (122, 68)], PARCH[2], 2, clip=hood)
    c.curve([(108, 28), (108, 50), (104, 70)], PARCH[2], 2, clip=hood)
    face = c.poly([(64, 32), (76, 27), (91, 29), (101, 40), (103, 55), (97, 70), (84, 76), (70, 73), (60, 62), (58, 46)])
    c.paint(face, None, flat=VOID, line=1)
    c.curve([(62, 33), (75, 25), (92, 27), (103, 40), (105, 56), (99, 71), (86, 79)], PARCH[5], 2, clip=hood)
    c.curve([(60, 36), (55, 50), (57, 64), (68, 75), (80, 79)], PARCH[3], 2, clip=hood)

    for points in ([(62, 39), (66, 40), (76, 47), (74, 51), (66, 50), (63, 46)],
                   [(98, 39), (94, 40), (84, 47), (86, 51), (94, 50), (97, 46)]):
        eye = c.poly(points)
        c.fill(eye, (84, 232, 214))
        c.glow(eye, (60, 190, 196), 4, .6)
    c.fill(c.poly([(65, 43), (73, 47), (72, 49), (67, 48)]), (232, 255, 250))
    c.fill(c.poly([(95, 43), (87, 47), (88, 49), (93, 48)]), (232, 255, 250))

    # A mouth that never closes.
    mouth = c.poly([(66, 57), (72, 61), (77, 57), (82, 61), (87, 56), (93, 59), (90, 69), (82, 74), (74, 73), (68, 66)])
    c.paint(mouth, None, flat=(54, 14, 44), line=1)
    c.fill(c.oval(80, 68, 8, 4), (104, 30, 60))
    for tooth in ([(67, 58), (72, 60), (70, 65)], [(75, 59), (80, 59), (78, 64)], [(84, 59), (89, 57), (87, 63)]):
        c.fill(c.poly(tooth), PARCH[5])

    # The roll it is still unwinding from, worn like a crown.
    for x, y in ((48, 26), (130, 13)):
        c.paint(c.stroke([(x, y), (89, 19.5)], [3.2, 3.2]), WOOD[2:], base=.55)
    c.roll(58, 24, 120, 15, 11)
    c.curve([(62, 28), (90, 25), (118, 19)], PARCH[2], 1)
    for x, y in ((42, 27), (136, 12)):
        knob = c.oval(x, y, 6, 6)
        c.paint(knob, GOLD[1:], base=.55, gain=.55, reach=6)
        c.px[x - 2, y - 2] = GOLD[5]
    for x, y in ((51, 25), (127, 14)):
        c.paint(c.oval(x, y, 2.5, 7, -.15), GOLD[1:5], base=.55, gain=.5, reach=4, line=1)
    c.spiral(59, 24, 5, 10, -.14)

    # The oath's seal, the same one that will close it, cracked right through.
    for points in ([(108, 92), (102, 115), (106, 112), (109, 117), (113, 96)], [(113, 96), (117, 117), (120, 112), (124, 114), (118, 92)]):
        c.paint(c.poly(points), WAX[1:4], base=.55, reach=4, line=1)
    disc = c.oval(112, 89, 11, 11)
    for a in range(10):
        disc |= c.oval(112 + 10 * math.cos(a * .63), 89 + 10 * math.sin(a * .63), 3, 3)
    c.paint(disc, WAX, base=.55, gain=.55, reach=9)
    c.paint(c.oval(112, 89, 7, 7), WAX[1:4], base=.45, gain=-.45, reach=5, line=0)
    c.paint(c.poly([(112, 84), (117, 89), (112, 94), (107, 89)]), WAX[2:], base=.6, gain=.5, reach=4, line=1)
    crack = [(115, 75), (110, 82), (115, 87), (109, 93), (113, 97), (110, 104)]
    c.line(crack, INK, 2)
    c.line([(x - 1, y) for x, y in crack], WAX[4], 1, clip=disc)

    # What it says pours out toward the hero and curls back on itself.
    ribbon(c, [(80, 69), (73, 87), (57, 101), (35, 103), (18, 92), (13, 72), (20, 54), (35, 46), (47, 55), (43, 69), (32, 68)],
           [7, 9, 10, 10.5, 10.5, 10, 9.5, 9, 7.5, 5.5, 3], 2.7, -.3)

    # Loose scraps that have torn away.
    for points in ([(12, 22), (22, 19), (25, 27), (19, 26), (15, 31)], [(144, 98), (152, 103), (147, 112), (146, 106), (141, 105)],
                   [(28, 122), (38, 118), (37, 127), (33, 124), (30, 129)], [(143, 18), (150, 22), (145, 27)]):
        c.paint(c.poly(points), PARCH[2:], base=.6, reach=5, line=1)
    c.save(path)


def oath_fallen(path):
    c = Art(156, 116, 29)
    ground(c, 14, 150, 108)
    # The roll is drawn on its own, then set a touch higher so a traveler can stand on it.
    floor, c.px = c.px, {}

    # A closed, sealed roll: nothing left to say.
    c.paint(c.stroke([(24, 90), (148, 80)], [4, 4]), WOOD[2:], base=.55)
    body = c.roll(41, 89, 133, 82, 21)
    for t in (-.42, .08, .52):
        c.curve([(46, 89 + 21 * t), (88, 86 + 21 * t), (130, 82 + 21 * t)], PARCH[2 if t < .3 else 1], 1, clip=body)
    c.line([(44, 75), (80, 72), (131, 68)], PARCH[5], 1, clip=body)
    knob = c.oval(148, 80, 6, 6)
    c.paint(knob, GOLD[1:], base=.55, gain=.55, reach=6)
    c.spiral(41, 89, 11, 21, -.08)
    hub = c.oval(34, 90, 5, 6)
    c.paint(hub, GOLD[1:], base=.55, gain=.55, reach=6)
    c.paint(c.oval(23, 90, 4, 4), GOLD[1:], base=.55, gain=.55, reach=5)

    # Ribbon round its middle, held by one whole seal.
    band = c.poly([(82, 64), (94, 63), (96, 106), (84, 107)])
    c.paint(band, WAX[0:4], base=.55, gain=.5, reach=6, line=1)
    for points in ([(83, 92), (90, 92), (81, 111), (77, 107), (72, 109)], [(92, 92), (98, 92), (108, 108), (103, 107), (100, 111)]):
        c.paint(c.poly(points), WAX[1:4], base=.55, reach=4, line=1)
    seal = c.oval(89, 87, 13, 13)
    for a in range(10):
        seal |= c.oval(89 + 12 * math.cos(a * .63), 87 + 12 * math.sin(a * .63), 3.4, 3.4)
    c.paint(seal, WAX, base=.55, gain=.55, reach=9)
    c.paint(c.oval(89, 87, 8, 8), WAX[1:4], base=.45, gain=-.45, reach=6, line=0)
    stamp = c.poly([(89, 81), (95, 87), (89, 93), (83, 87)])
    c.paint(stamp, WAX[2:], base=.55, gain=.55, reach=5, line=1)
    c.sparkle(79, 77)
    floor.update({(x, y - 2): color for (x, y), color in c.px.items()})
    c.px = floor

    # The pen is put away beside it.
    pot = c.poly([(128, 97), (142, 97), (144, 100), (144, 109), (126, 109), (126, 100)])
    c.paint(pot, NIGHT, base=.5, gain=.55, reach=7)
    neck = c.poly([(131, 92), (139, 92), (139, 96), (131, 96)])
    c.paint(neck, NIGHT[1:], base=.5, reach=4, line=1)
    feather = c.poly([(136, 92), (138, 76), (145, 62), (153, 56), (150, 70), (143, 82)])
    c.paint(feather, GLOVE, base=.6, gain=.45, reach=7, line=1)
    c.line([(135, 93), (140, 78), (151, 59)], GLOVE[0], 1)
    for x, y in ((22, 68), (124, 56)):
        c.sparkle(x, y, size=2)
    c.save(path)


def ground(c, x0, x1, y):
    """A few flat stones and tufts so a thing can rest somewhere."""
    for i, x in enumerate(range(x0, x1 - 10, 19)):
        w = min(15 + (i * 7) % 8, x1 - x - 4)
        stone = c.oval(x + w / 2 + 2, y + (i * 5) % 3, w / 2 + 2, 3.5)
        c.paint(stone, STONE[1:4], base=.55, gain=.5, reach=5, line=1)
    for x in range(x0 + 6, x1, 31):
        for dx, h in ((-2, 3), (0, 5), (2, 3)):
            c.line([(x + dx // 2, y + 2), (x + dx, y + 2 - h)], GREEN[1])
        c.px[x, y - 3] = GREEN[2]


# ---------------------------------------------------------------- The Ink Flood

def timber(c, points, grain_lines=(), ramp=WOOD, base=.52):
    mask = c.poly(points)
    c.paint(mask, ramp, base=base, gain=.4, reach=7)
    for line in grain_lines:
        c.line(line, ramp[1], 1, clip=mask)
    return mask


def rivet(c, x, y):
    c.paint(c.oval(x, y, 1.6, 1.6), IRON[2:], base=.55, gain=.5, reach=3, line=1)


def page(c, cx, cy, w, h, turn, blot=False):
    cos, sin = math.cos(turn), math.sin(turn)
    pts = [(cx + u * cos - v * sin, cy + u * sin + v * cos) for u, v in ((-w, -h), (w, -h), (w, h - 3), (w - 3, h), (-w, h))]
    mask = c.poly(pts)
    c.paint(mask, PARCH[3:], base=.6, gain=.35, reach=6)
    for k in range(int(-h) + 3, int(h) - 2, 3):
        c.line([(cx - (w - 2) * cos - k * sin, cy - (w - 2) * sin + k * cos),
                (cx + (w - 3) * cos - k * sin, cy + (w - 3) * sin + k * cos)], SCRIPT, 1, clip=mask)
    if blot:
        stain = c.oval(cx + w * .4, cy + h * .35, w * .55, h * .4, turn)
        for dx, dy, r in ((-3, -3, 1.6), (4, 1, 1.8), (0, 4, 1.4)):
            stain |= c.oval(cx + w * .4 + dx, cy + h * .35 + dy, r, r)
        c.fill(stain & mask, BLACK[1])


def drop(c, x, y, r, angle):
    """A thrown gobbet of ink with its tail pointing back the way it came."""
    tx, ty = x + math.cos(angle) * r * 2.6, y + math.sin(angle) * r * 2.6
    nx, ny = -math.sin(angle) * r * .8, math.cos(angle) * r * .8
    mask = c.oval(x, y, r, r) | c.poly([(x + nx, y + ny), (tx, ty), (x - nx, y - ny)])
    c.paint(mask, BLACK[2:5], base=.45, gain=.45, reach=5)
    c.px[round(x - r * .4), round(y - r * .4)] = BLACK[5]


def ink_flood(path):
    """A breaking wave of spoiled ink. The curl of the crest is its mouth, and it faces the hero."""
    c = Art(156, 168, 31)
    ink = [(16, 9, 36), (33, 20, 68), (55, 34, 108), (84, 55, 156), (124, 90, 202), (178, 146, 242), (232, 222, 255)]

    # The maw goes down first: the hollow under the breaking crest.
    maw = c.poly(spline([(14, 66), (24, 50), (44, 40), (68, 42), (84, 56), (86, 74), (76, 90), (58, 102), (40, 112),
                         (30, 108), (22, 90), (14, 66)], 14))
    c.fill(maw, (20, 5, 28))
    for rx, ry, color in ((24, 20, (48, 8, 48)), (17, 14, (86, 14, 68)), (10, 8, (146, 28, 86))):
        c.fill(c.oval(62, 74, rx, ry, -.5) & maw, color)

    outer = [(132, 168), (146, 140), (150, 118), (141, 96), (149, 70), (143, 46), (131, 26), (112, 11), (88, 4), (62, 6), (40, 16),
             (22, 31), (10, 47), (5, 62)]
    inner = [(13, 62), (24, 49), (40, 43), (58, 42), (73, 48), (83, 60), (84, 75), (76, 88), (62, 98), (46, 107),
             (32, 120), (20, 138), (6, 150), (16, 156), (18, 168)]
    wave = c.poly(spline(outer, 14) + spline(inner, 14))
    # The crest ends in hooked fingers, and more tear off the back of it.
    for points, radii in (([(20, 40), (8, 54), (4, 68), (7, 80), (13, 79)], [10, 6, 3.4, 2.2, 1.2]),
                          ([(30, 36), (20, 52), (18, 64), (22, 72)], [9, 4.5, 2.6, 1.4]),
                          ([(42, 34), (34, 48), (34, 58), (38, 62)], [8, 4, 2.4, 1.2]),
                          ([(128, 24), (141, 14), (151, 20), (149, 30)], [9, 4.5, 2.4, 1.4]),
                          ([(143, 52), (153, 46), (152, 37)], [6, 3, 1.4]),
                          ([(143, 110), (153, 102), (152, 93)], [6, 3, 1.4]),
                          ([(108, 9), (118, 1), (129, 3), (129, 10)], [7, 3.4, 2.2, 1.2])):
        wave |= c.stroke(points, radii)
    for x, y, r in ((27, 28, 5.6), (41, 16, 5), (57, 9, 5.4), (74, 6, 4.6), (91, 6, 5)):
        wave |= c.oval(x, y, r, r)
    c.paint(wave, ink[1:5], base=.46, gain=.6, reach=16)

    # Long bands of light sliding round the curl, so it reads as moving liquid.
    inside = {(x, y) for x, y in wave if (x - 3, y - 3) in wave and (x + 3, y + 3) in wave}

    def flow(points, level, width):
        c.curve(points, ink[level], width, clip=inside)

    flow([(150, 160), (148, 112), (146, 70), (134, 42), (114, 23), (88, 15), (62, 19), (42, 30), (26, 46)], 4, 3)
    flow([(136, 164), (138, 116), (136, 78), (126, 52), (112, 38)], 0, 3)
    flow([(131, 162), (132, 118), (130, 82), (119, 57), (104, 42), (86, 32)], 4, 2)
    flow([(112, 164), (118, 128), (118, 94), (110, 70), (98, 54)], 3, 4)
    flow([(92, 160), (104, 130), (103, 96), (94, 78)], 0, 3)
    flow([(72, 164), (88, 134), (94, 108), (92, 90)], 4, 2)
    flow([(42, 162), (60, 130), (74, 112), (84, 96)], 3, 3)
    flow([(26, 160), (40, 136), (56, 118), (74, 100)], 4, 1)
    flow([(146, 150), (146, 104)], 5, 1)
    # Moonlight along every upper edge, and a pale lip around the mouth.
    for x, y in wave:
        if (x - 1, y - 1) not in wave or (x, y - 2) not in wave:
            c.px[x, y] = ink[5] if y < 70 or x < 60 else ink[4]
    c.curve([(16, 61), (27, 50), (42, 44), (58, 43), (72, 49), (82, 61), (82, 74), (74, 86), (60, 97), (46, 106),
             (34, 116)], ink[5], 2)

    # Foam riding the crest, curling at each swell.
    for x, y in list(wave):
        if y > 52 or x > 124:
            continue
        deep = 1
        while deep < 9 and (x, y - deep) in wave:
            deep += 1
        band = 3 + round(2.2 * math.sin(x * .5) + 1.4 * math.sin(x * .19 + 2))
        if deep <= 2:
            c.px[x, y] = ink[6]
        elif deep <= band:
            c.px[x, y] = ink[5]
    for x, y in ((28, 29), (42, 18), (58, 11), (75, 8), (92, 8), (108, 13)):
        c.curve([(x + 6, y + 6), (x + 2, y + 2), (x - 3, y + 4), (x - 2, y + 9), (x + 2, y + 8)], ink[6], 1, clip=wave)
    for x, y in ((12, 78), (21, 70), (37, 61)):
        c.fill(c.oval(x, y, 1.4, 2), ink[6])
    for x, y, r in ((4, 46, 1.6), (10, 30, 2.4), (19, 18, 1.4), (33, 8, 2), (48, 2, 1.4), (121, 3, 1.6)):
        c.paint(c.oval(x, y + 1, r, r), ink[3:6], base=.6, gain=.4, reach=3, line=1)

    # Fangs of dripping ink, top and bottom.
    for x0, y0, x1, tip_x, tip_y in ((27, 48, 37, 31, 63), (40, 43, 52, 45, 62), (58, 42, 68, 61, 57),
                                     (73, 49, 80, 72, 61)):
        fang = c.poly([(x0, y0), (x1, y0), (tip_x, tip_y)])
        c.paint(fang, [(170, 150, 220), (214, 200, 250), (250, 246, 255)], base=.55, gain=.6, reach=6, line=1)
    for x0, y0, x1, y1, tip_x, tip_y in ((29, 108, 40, 108, 30, 94), (44, 107, 54, 101, 45, 89),
                                         (60, 98, 69, 92, 59, 82)):
        fang = c.poly([(x0, y0), (x1, y1), (tip_x, tip_y)])
        c.paint(fang, [(170, 150, 220), (214, 200, 250), (250, 246, 255)], base=.55, gain=.6, reach=6, line=1)

    # Two burning eyes under a heavy knitted brow.
    eyes = (c.poly([(36, 22), (46, 22), (60, 31), (57, 37), (45, 36), (38, 30)]),
            c.poly([(101, 17), (91, 18), (73, 30), (76, 36), (91, 34), (99, 26)]))
    for eye in eyes:
        c.outline(eye, 3, ink[0])
        c.fill(eye, (255, 120, 40))
        c.glow(eye, (240, 90, 50), 5, .7)
    c.fill(c.poly([(41, 26), (47, 26), (56, 32), (54, 35), (46, 34)]), (255, 210, 72))
    c.fill(c.poly([(95, 21), (88, 22), (78, 30), (80, 33), (90, 31)]), (255, 210, 72))
    c.fill(c.oval(51, 31, 2.2, 2), (255, 253, 224))
    c.fill(c.oval(83, 28, 2.6, 2.2), (255, 253, 224))
    brow = c.poly([(30, 15), (44, 17), (62, 27), (67, 31), (73, 26), (94, 12), (110, 12), (100, 17), (74, 33),
                   (67, 39), (59, 33), (44, 23)])
    c.fill(brow, ink[0])
    c.curve([(30, 14), (45, 16), (62, 26), (66, 29)], ink[5], 1)
    c.curve([(70, 26), (92, 11), (109, 11)], ink[5], 1)

    # What is left of the press it burst out of, tumbling in the flood.
    for points, grain in (([(92, 88), (100, 80), (138, 108), (133, 112), (136, 117), (130, 118), (120, 110), (122, 116)],
                           [[(99, 85), (128, 107)]]),
                          ([(108, 130), (146, 116), (151, 126), (140, 128), (146, 133), (112, 141), (116, 134)],
                           [[(115, 133), (142, 123)]])):
        timber(c, points, grain, base=.6)
    for x, y in ((100, 87), (141, 122)):
        rivet(c, x, y)
    screw = c.stroke([(141, 74), (120, 90)], [5, 5])
    c.paint(screw, IRON[1:], base=.55, gain=.55, reach=7)
    for i in range(5):
        c.line([(120 + i * 5, 84 - i * 4), (125 + i * 5, 92 - i * 4)], IRON[1], 1, clip=screw)
    c.paint(c.oval(143, 72, 5.5, 5.5), IRON[2:], base=.55, gain=.55, reach=5)

    # Pages from the spoiled batch, swept up in it.
    page(c, 117, 57, 8, 10, .42, True)
    page(c, 85, 116, 9, 10, -.45, True)
    page(c, 18, 105, 8, 10, -.36, True)
    page(c, 146, 100, 6, 8, .62, True)

    for x, y, r, a in ((6, 20, 2.6, .5), (7, 96, 2.8, -.4), (33, 128, 2.4, -.8), (5, 130, 2.2, -.6), (26, 82, 1.8, -.5),
                       (152, 128, 2.2, 2.5)):
        drop(c, x, y, r, a)
    c.save(path, fade=134)


def stack(c, x0, x1, top, bottom):
    """Pages squared up in a pile, seen a little from above."""
    body = set()
    shifts = [(0, 0, 1, 0, -1, 0, 0, 1)[(y // 3) % 8] for y in range(top + 6, bottom)]
    for y, shift in zip(range(top + 6, bottom), shifts):
        body |= {(x, y) for x in range(x0 + shift, x1 + shift + 1)}
    c.paint(body, PARCH[3:], base=.6, gain=.5, reach=9)
    for i, y in enumerate(range(top + 8, bottom, 3)):
        c.line([(x0 - 1, y), (x1 + 1, y)], PARCH[2], 1, clip=body)
        c.line([(x0 + 3 + (i * 11) % 23, y), (x0 + 9 + (i * 11) % 23, y)], PARCH[4], 1, clip=body)
    c.line([(x1 - 3, top + 6), (x1 - 3, bottom)], PARCH[2], 4, clip=body)
    sheet = c.poly([(x0, top + 6), (x0 + 5, top), (x1 + 4, top), (x1, top + 6)])
    c.paint(sheet, PARCH[4:], base=.6, gain=.3, reach=5, line=1)
    for y in (top + 2, top + 4):
        c.writing([(x0 + 5, x1 - 1, y)], sheet, margin=1)


def press_fallen(path):
    c = Art(156, 116, 37)
    ground(c, 6, 152, 109)

    # The press, square and whole again.
    timber(c, [(77, 100), (152, 100), (152, 109), (77, 109)], [[(82, 105), (146, 105)]], base=.5)
    for x in (80, 136):
        timber(c, [(x, 16), (x + 12, 16), (x + 12, 101), (x, 101)],
               [[(x + 4, 22), (x + 4, 96)], [(x + 8, 40), (x + 8, 74)]], base=.52)
    cap = timber(c, [(74, 10), (154, 10), (154, 27), (74, 27)], [[(80, 19), (148, 19)]], base=.56)
    c.line([(74, 11), (154, 11)], WOOD[5], 1, clip=cap)
    timber(c, [(78, 3), (150, 3), (152, 9), (76, 9)], base=.62)
    for x in (86, 142):
        rivet(c, x, 18)
    screw = c.poly([(109, 28), (119, 28), (119, 58), (109, 58)])
    c.paint(screw, IRON, base=.5, gain=.55, reach=8)
    for y in range(31, 58, 5):
        c.line([(108, y + 3), (119, y)], IRON[1], 2, clip=screw)
    c.paint(c.stroke([(96, 46), (114, 45), (132, 44)], [2.2, 3.2, 2.2]), IRON[1:], base=.55, reach=5)
    for x in (95, 133):
        c.paint(c.oval(x, 45, 4, 4), GOLD[1:], base=.55, gain=.55, reach=5)
    platen = timber(c, [(94, 58), (134, 58), (134, 68), (94, 68)], ramp=IRON, base=.6)
    c.line([(96, 60), (131, 60)], IRON[5], 1, clip=platen)
    timber(c, [(92, 78), (136, 78), (136, 86), (92, 86)], base=.6)
    c.paint(c.poly([(96, 74), (130, 74), (133, 77), (93, 77)]), PARCH[3:], base=.7, reach=4, line=1)
    c.line([(100, 76), (110, 76)], SCRIPT)
    c.line([(113, 76), (124, 76)], SCRIPT)
    for x in (96, 128):
        timber(c, [(x, 87), (x + 6, 87), (x + 6, 99), (x, 99)], base=.45)

    # A neat stack of clean pages, and the ink corked up.
    stack(c, 36, 76, 63, 108)
    jar = c.poly([(10, 92), (26, 92), (28, 96), (28, 109), (8, 109), (8, 96)])
    c.paint(jar, BLACK[1:], base=.45, gain=.55, reach=8)
    c.line([(11, 97), (11, 104)], BLACK[5], 2)
    c.paint(c.poly([(13, 86), (23, 86), (23, 91), (13, 91)]), WOOD[3:], base=.6, reach=4, line=1)
    for x, y in ((61, 48), (26, 70), (66, 30)):
        c.sparkle(x, y)
    c.save(path)


# ---------------------------------------------------------------- The False Prophet

def mask_face(c, cx, cy, rx, ry, turn=0.0):
    """A gilt face fixed in a smile. Eyes are holes with nothing looking out."""
    cos, sin = math.cos(turn), math.sin(turn)

    def at(u, v):
        return cx + u * rx * cos - v * ry * sin, cy + u * rx * sin + v * ry * cos

    outline = [(-.98, -.42), (-.72, -.86), (-.28, -1.02), (0, -.94), (.28, -1.02), (.72, -.86), (.98, -.42),
               (.96, .14), (.72, .62), (.36, .93), (0, 1.04), (-.36, .93), (-.72, .62), (-.96, .14)]
    face = c.poly([at(u, v) for u, v in outline])
    c.paint(face, GOLD[1:], base=.62, gain=.52, reach=int(rx))
    c.curve([at(-.82, -.34), at(-.55, -.56), at(-.2, -.45)], GOLD[1], 2, clip=face)
    c.curve([at(.2, -.45), at(.55, -.56), at(.82, -.34)], GOLD[1], 2, clip=face)
    c.curve([at(-.62, -.72), at(-.3, -.86), at(-.06, -.74)], GOLD[5], 1, clip=face)
    # Arched, laughing eye holes.
    for side in (-1, 1):
        hole = c.poly([at(side * .18, -.14), at(side * .32, -.33), at(side * .50, -.38), at(side * .68, -.31),
                       at(side * .82, -.10), at(side * .66, -.17), at(side * .50, -.20), at(side * .34, -.16)])
        c.outline(hole & face, 1, GOLD[0])
        c.fill(hole, VOID)
    c.line([at(-.04, -.30), at(-.10, .16), at(.06, .19)], GOLD[1], 1, clip=face)
    c.line([at(.04, -.30), at(.02, .06)], GOLD[5], 1, clip=face)
    for side in (-1, 1):
        cheek = c.oval(*at(side * .60, .16), rx * .16, ry * .09, turn)
        c.fill(cheek & face, (240, 128, 74))
    grin = c.poly([at(-.70, .24), at(-.42, .36), at(0, .42), at(.42, .36), at(.70, .24),
                   at(.52, .56), at(.26, .72), at(0, .77), at(-.26, .72), at(-.52, .56)])
    c.outline(grin & face, 1, GOLD[0])
    c.fill(grin, VOID)
    teeth = c.poly([at(-.60, .30), at(0, .46), at(.60, .30), at(.52, .44), at(0, .57), at(-.52, .44)])
    c.fill(teeth & grin, (255, 248, 222))
    for u in (-.26, 0, .26):
        c.line([at(u, .34), at(u, .56)], GOLD[3], 1, clip=teeth & grin)


def glove(c, cx, cy, turn):
    cos, sin = math.cos(turn), math.sin(turn)

    def at(u, v):
        return cx + u * cos - v * sin, cy + u * sin + v * cos

    palm = c.oval(cx, cy, 6.5, 6, turn)
    for u, v, a, b in ((-4, -3, -8, -12), (-1, -4, -2, -15), (2, -4, 4, -14), (4, -2, 9, -10)):
        palm |= c.stroke([at(u, v), at(a, b)], [2.2, 1.8])
    palm |= c.stroke([at(4, 2), at(11, -1)], [2.4, 1.8])
    c.paint(palm, GLOVE, base=.6, gain=.45, reach=7)
    cuff = c.poly([at(-6, 5), at(6, 5), at(8, 10), at(-8, 10)])
    c.paint(cuff, GOLD[1:5], base=.58, reach=5, line=1)


def prophet(path):
    c = Art(156, 168, 41)
    hx, hy = 90, 38

    # A halo of gilt spikes, borrowed glory.
    for i in range(13):
        a = math.pi * (.86 + i * .107)
        long = 37 if i % 2 == 0 else 31
        tip = (hx + math.cos(a) * long, hy + math.sin(a) * long)
        left = (hx + math.cos(a - .085) * 22, hy + math.sin(a - .085) * 22)
        right = (hx + math.cos(a + .085) * 22, hy + math.sin(a + .085) * 22)
        c.paint(c.poly([left, tip, right]), GOLD[1:5], base=.56, gain=.45, reach=5, line=1)

    # Cloak behind, wide and heavy.
    cloak = c.poly([(72, 58), (110, 56), (130, 74), (138, 108), (151, 150), (137, 146), (132, 162), (118, 150),
                    (104, 164), (90, 150), (76, 163), (66, 149), (50, 158), (58, 120), (62, 82)])
    c.paint(cloak, ROBE[0:4], base=.5, gain=.44, reach=20)
    for fold in ([(124, 84), (130, 116), (140, 146)], [(116, 98), (118, 126), (122, 150)], [(70, 96), (64, 126), (60, 150)]):
        c.curve(fold, ROBE[0], 2, clip=cloak)
    c.curve([(131, 84), (137, 114), (147, 144)], ROBE[3], 1, clip=cloak)

    # The robe falls open, and there is nothing inside it.
    inside = c.poly([(82, 72), (103, 72), (108, 112), (118, 154), (104, 148), (94, 158), (82, 146), (68, 152), (76, 112)])
    c.paint(inside, None, flat=VOID, line=2)
    for x, y in ((90, 128), (99, 140), (84, 140)):
        c.coin(x, y, 2.6, .4, .7)
    for edge in ([(82, 72), (76, 112), (68, 150)], [(103, 72), (108, 112), (118, 152)]):
        c.curve(edge, GOLD[1], 4)
        c.curve([(x - 1, y) for x, y in edge], GOLD[3], 2)

    # Raised arm: a wide sleeve, a gap, a glove with no wrist.
    sleeve = c.poly([(108, 70), (122, 62), (133, 48), (147, 56), (143, 68), (147, 92), (134, 86), (126, 90), (112, 86)])
    c.paint(sleeve, ROBE[1:], base=.52, gain=.44, reach=12)
    rim = c.oval(140, 52, 10, 6.5, .6)
    c.paint(rim, GOLD[1:5], base=.6, gain=.4, reach=6)
    c.fill(c.oval(140.5, 51, 7, 4, .6), VOID)
    c.curve([(116, 76), (130, 72), (140, 62)], ROBE[1], 2, clip=sleeve)
    glove(c, 141, 31, .34)

    # Tabard shoulders with a gold fringe.
    mantle = c.poly([(66, 62), (80, 54), (108, 52), (124, 60), (132, 76), (118, 78), (106, 70), (93, 82), (80, 70), (66, 80), (57, 76)])
    c.paint(mantle, ROBE[2:], base=.52, gain=.48, reach=12)
    for a, b in (((57, 76), (66, 80)), ((66, 80), (80, 70)), ((80, 70), (93, 82)), ((93, 82), (106, 70)),
                 ((106, 70), (118, 78)), ((118, 78), (132, 76))):
        c.line([a, b], GOLD[2], 3)
        c.line([(a[0], a[1] - 1), (b[0], b[1] - 1)], GOLD[4], 1)
        x, y = (a[0] + b[0]) // 2, (a[1] + b[1]) // 2 + 4
        c.paint(c.oval(x, y, 1.6, 2.6), GOLD[2:5], base=.55, reach=3, line=1)
    clasp = c.poly([(93, 68), (99, 75), (93, 82), (87, 75)])
    c.paint(clasp, GOLD[1:], base=.55, gain=.55, reach=6, line=1)

    # An empty hood, and the face held just in front of it.
    hood = c.poly([(66, 40), (72, 21), (86, 12), (102, 14), (114, 27), (117, 46), (110, 62), (96, 66), (78, 62), (69, 54)])
    c.paint(hood, ROBE[1:], base=.52, gain=.5, reach=14)
    hollow = c.oval(91, 39, 19, 22, .12)
    c.paint(hollow, None, flat=VOID, line=1)
    mask_face(c, 80, 40, 16, 21, -.14)
    c.sparkle(70, 27)

    # A herald's horn, blown by no one, pouring applause at the hero.
    horn = c.stroke([(92, 90), (70, 86), (46, 76), (31, 68)], [2.4, 2.8, 3.4, 4.6])
    c.paint(horn, GOLD[1:], base=.56, gain=.55, reach=7)
    bell = c.poly([(34, 62), (24, 49), (13, 74), (28, 74)])
    c.paint(bell, GOLD[1:], base=.56, gain=.55, reach=9)
    mouth = c.oval(18, 61, 5.5, 14, .45)
    c.paint(mouth, GOLD[2:], base=.6, gain=.5, reach=6)
    c.fill(c.oval(19, 62, 3, 10, .45), GOLD[0])
    c.paint(c.oval(94, 91, 2.6, 4, -.3), GOLD[1:5], base=.55, reach=4, line=1)
    banner = c.poly([(46, 81), (70, 90), (66, 118), (59, 111), (52, 120), (43, 106)])
    c.paint(banner, NIGHT, base=.52, gain=.42, reach=10)
    c.line([(46, 82), (43, 106)], GOLD[3], 2, clip=banner)
    c.line([(69, 90), (66, 116)], GOLD[2], 2, clip=banner)
    emblem = c.poly([(57, 91), (59, 97), (65, 100), (59, 102), (56, 108), (54, 102), (48, 99), (55, 96)])
    c.paint(emblem, GOLD[2:], base=.6, reach=4, line=1)
    for x in (52, 62):
        c.line([(x, 83 if x == 52 else 87), (x, 86 if x == 52 else 90)], GOLD[3], 2)

    # The second glove grips the horn from empty air.
    front = c.poly(spline([(106, 74), (119, 81), (122, 98), (116, 110), (105, 110), (92, 106), (90, 93), (101, 94), (106, 90), (106, 74)], 8))
    c.paint(front, ROBE[2:], base=.5, gain=.44, reach=10)
    c.curve([(116, 86), (114, 100), (104, 103), (95, 101)], ROBE[1], 2, clip=front)
    c.paint(c.oval(91, 100, 4, 7.5, .3), GOLD[1:5], base=.6, gain=.4, reach=5, line=1)
    c.fill(c.oval(90, 100, 2, 5, .3), VOID)
    grip = c.oval(74, 87, 6, 6.5)
    c.paint(grip, GLOVE, base=.6, gain=.45, reach=7)
    for y in (84, 87, 90):
        c.line([(69, y), (74, y + 1)], GLOVE[0], 1, clip=grip)
    c.paint(c.poly([(78, 82), (84, 85), (82, 94), (77, 92)]), GOLD[1:5], base=.58, reach=5, line=1)

    # Applause, as coin: a fountain out of the horn that rains down toward the hero.
    for x, y, r, turn, flat in ((21, 45, 5.2, .4, .85), (14, 34, 4.4, -.5, .65), (27, 32, 3.8, .7, .9), (19, 20, 3.6, .2, .6),
                                (34, 19, 4.6, -.3, .85), (47, 12, 3.4, .6, .55), (9, 47, 4, .1, .7), (7, 62, 5, -.4, .9),
                                (10, 79, 4.4, .8, .6), (20, 86, 5.4, .1, .95), (8, 96, 3.6, -.7, .8), (16, 108, 5, .5, .65),
                                (30, 101, 3.6, -.2, .9), (9, 124, 3.8, .3, .9), (25, 120, 5.4, -.5, .8), (37, 113, 3, .9, .5),
                                (19, 139, 4.2, .6, .55), (34, 133, 4.8, .1, .9), (47, 126, 3.2, -.6, .7), (31, 153, 3.6, .4, .8),
                                (48, 147, 4.4, -.2, .6), (127, 13, 3.6, .6, .65), (149, 11, 4, -.3, .85), (115, 6, 3, .1, .8),
                                (152, 27, 2.6, -.5, .7), (131, 30, 2.4, .7, .6), (151, 74, 3, .5, .6)):
        if x < 60 and y > 75:
            # Falling coins drag a short streak of light above them.
            c.line([(x + 1, y - r - 7), (x, y - r - 3)], GOLD[2])
        c.coin(x, y, r, turn, flat)
    for x, y in ((17, 41), (44, 33), (31, 84), (140, 8), (42, 112), (63, 6)):
        c.sparkle(x, y)
    c.save(path)


def ledger(c):
    """An open account book, propped so the entries can be read."""
    def down(y):
        return 106 - (106 - y) * .87

    def at(points):
        return [(43 + (x - 47) * .82, down(y)) for x, y in points]

    cover = c.poly(at([(52, 56), (99, 62), (147, 55), (155, 96), (101, 105), (47, 97)]))
    c.paint(cover, ROBE[1:], base=.5, gain=.4, reach=8)
    left = c.poly(at(spline([(55, 57), (74, 54), (90, 58), (99, 64)], 8) + [(99, 99), (90, 94), (72, 91), (51, 93)]))
    right = c.poly(at(spline([(99, 64), (108, 57), (125, 53), (144, 56)], 8) + [(151, 92), (128, 89), (110, 93), (99, 99)]))
    for leaf, level in ((left, .72), (right, .62)):
        c.paint(leaf, PARCH[2:], base=level, gain=.3, reach=10, line=1)
    c.line(at([(99, 64), (99, 99)]), PARCH[1], 2)
    c.line(at([(96, 66), (96, 96)]), PARCH[3], 2, clip=left)
    for i in range(4):
        y = 73 + i * 5
        c.writing([(52, 80, y)], left, slope=.07, margin=2)
        c.writing([(92, 112, y)], right, slope=-.08, margin=2)
        tx, ty = 115 + i // 2, y - 2
        c.line([(tx - 2, ty), (tx, ty + 2), (tx + 4, ty - 2)], GREEN[0], 2, clip=right)
    ribbon_mark = c.poly(at([(101, 66), (106, 66), (111, 111), (107, 108), (103, 113)]))
    c.paint(ribbon_mark, NIGHT[1:], base=.55, reach=4, line=1)


def record(c, x0, x1, y0, y1, ramp):
    """A closed ledger lying flat, page edges showing."""
    book = c.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    c.paint(book, ramp, base=.55, gain=.45, reach=5)
    c.paint(c.poly([(x0 + 4, y0 + 3), (x1, y0 + 3), (x1, y1 - 3), (x0 + 4, y1 - 3)]), PARCH[2:], base=.65, reach=4, line=0)
    c.line([(x0 + 2, y0 + 1), (x0 + 2, y1 - 1)], GOLD[3], 2, clip=book)


def prophet_fallen(path):
    c = Art(156, 116, 43)
    ground(c, 6, 153, 108)

    # A reading stand holds the open ledger.
    timber(c, [(78, 98), (96, 98), (98, 106), (76, 106)], base=.46)
    timber(c, [(66, 104), (108, 104), (110, 110), (64, 110)], base=.52)
    ledger(c)

    # The mask lies where it was set down, face up and harmless.
    mask_face(c, 27, 87, 18, 22, -.42)
    cord = [(43, 78), (51, 88), (46, 100), (54, 108), (63, 106)]
    c.curve(cord, INK, 3)
    c.curve(cord, WAX[3], 1)

    # A lantern left burning over the closed records.
    record(c, 126, 153, 98, 108, ROBE[1:])
    record(c, 129, 151, 88, 98, NIGHT)
    c.paint(c.stroke([(136, 63), (140, 58), (144, 63)], [1.2, 1.2, 1.2]), IRON[2:], base=.55, reach=3, line=1)
    c.paint(c.poly([(133, 68), (138, 63), (143, 63), (148, 68)]), IRON[1:], base=.55, reach=5)
    glass = c.poly([(135, 70), (146, 70), (146, 82), (135, 82)])
    c.paint(glass, GOLD[3:], base=.55, gain=.45, reach=6)
    c.fill(c.poly([(140, 72), (143, 77), (141, 80), (139, 80), (138, 77)]), (255, 255, 236))
    c.glow(glass, (255, 200, 90), 6, .5)
    c.line([(140, 70), (140, 71)], IRON[1], 2)
    c.paint(c.poly([(133, 83), (148, 83), (148, 86), (133, 86)]), IRON[1:], base=.55, reach=4, line=1)
    for x, y in ((12, 60), (48, 44), (140, 46)):
        c.sparkle(x, y)
    c.save(path)


FOES = {
    "oath": oath, "oath-fallen": oath_fallen,
    "ink-flood": ink_flood, "ink-flood-fallen": press_fallen,
    "false-prophet": prophet, "false-prophet-fallen": prophet_fallen,
}


if __name__ == "__main__":
    out = Path(sys.argv[1]) / "foes"
    out.mkdir(parents=True, exist_ok=True)
    for name, draw in FOES.items():
        draw(out / (name + ".webp"))
