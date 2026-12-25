"""Draw three region bosses and what each one becomes when the problem is healed.

The Unrepeatable Storm (Launchpad), The Tide Eater (Mathematical Isles) and
The Eternal Winter (Machine Learning Lands).
"""

import math
import sys
from pathlib import Path

from draw_giant import INK, LIGHT, Canvas, shade

CLOUD = [(33, 27, 66), (52, 45, 98), (76, 70, 132), (108, 106, 168), (150, 154, 204), (206, 214, 240)]
SPARK = [(214, 122, 44), (255, 190, 62), (255, 232, 112), (255, 252, 214)]
GLOW = [(28, 104, 150), (60, 188, 214), (146, 244, 250), (240, 255, 255)]
PARCH = [(112, 82, 66), (164, 128, 90), (208, 176, 124), (236, 212, 160), (250, 234, 192)]
CORAL = (206, 66, 76)

SEA = [(10, 34, 58), (14, 58, 82), (20, 88, 106), (32, 126, 126), (66, 170, 146), (142, 218, 178)]
BELLY = [(104, 86, 82), (152, 134, 106), (196, 178, 128), (232, 216, 156), (250, 240, 196)]
FIN = [(72, 28, 74), (124, 42, 100), (182, 62, 114), (228, 102, 124), (250, 160, 146)]
FOAM = [(60, 134, 166), (112, 188, 208), (184, 232, 236), (240, 253, 250)]
BONE = [(130, 118, 120), (190, 178, 156), (234, 224, 190), (255, 250, 228)]
WATER = [(14, 34, 70), (20, 52, 94), (30, 76, 118), (48, 108, 144), (94, 164, 184), (176, 226, 228)]

ICE = [(36, 52, 102), (54, 88, 148), (82, 132, 190), (126, 182, 222), (180, 222, 244), (234, 250, 255)]
ROBE = [(21, 19, 50), (32, 31, 78), (47, 49, 108), (68, 74, 140), (98, 110, 172), (138, 156, 204)]
FUR = [(104, 116, 160), (146, 162, 198), (192, 206, 232), (228, 238, 250), (255, 255, 255)]
LEATHER = [(52, 28, 30), (84, 46, 36), (120, 70, 46), (160, 100, 60), (196, 138, 80)]
WHEAT = [(132, 82, 40), (188, 130, 48), (232, 184, 70)]

COPPER = [(70, 30, 32), (112, 50, 40), (158, 80, 50), (202, 116, 66), (236, 162, 94), (255, 214, 150)]
PATINA = [(30, 82, 82), (56, 128, 114), (104, 176, 148)]
SLATE = [(36, 36, 66), (54, 56, 92), (78, 84, 122), (108, 118, 154), (148, 158, 188), (194, 202, 218)]
WOOD = [(46, 26, 32), (74, 42, 40), (108, 64, 48), (146, 92, 60), (184, 126, 78), (218, 166, 106)]
ROPE = [(96, 68, 52), (146, 108, 70), (196, 156, 96), (232, 200, 132)]
LEAF = [(22, 66, 52), (34, 100, 62), (62, 138, 66), (110, 176, 72), (170, 212, 86), (222, 240, 130)]
SOIL = [(34, 22, 32), (56, 36, 40), (82, 54, 46), (112, 76, 56), (142, 102, 70)]


def mix(a, b, t):
    return tuple(round(i + (j - i) * t) for i, j in zip(a, b))


def ellipse(cx, cy, rx, ry, turn=0.0):
    cos, sin = math.cos(turn), math.sin(turn)
    reach = int(max(rx, ry)) + 2
    mask = set()
    for y in range(int(cy) - reach, int(cy) + reach + 1):
        for x in range(int(cx) - reach, int(cx) + reach + 1):
            u, v = (x - cx) * cos + (y - cy) * sin, (y - cy) * cos - (x - cx) * sin
            if (u / rx) ** 2 + (v / ry) ** 2 <= 1:
                mask.add((x, y))
    return mask


def poly(*points):
    mask = set()
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
        cuts = sorted(
            x0 + (y + .01 - y0) * (x1 - x0) / (y1 - y0)
            for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1])
            if (y0 > y + .01) != (y1 > y + .01)
        )
        for left, right in zip(cuts[::2], cuts[1::2]):
            mask.update((x, y) for x in range(math.ceil(left), math.floor(right) + 1))
    return mask


def curve(points, step=.5):
    """A smooth line through the points, sampled about every half pixel. Yields x, y, position in the point list."""
    ends = [points[0], *points, points[-1]]
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = ends[i:i + 4]
        count = max(2, int(math.dist(p1, p2) / step))
        for n in range(count):
            t = n / count
            x, y = (.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                          + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1))
            out.append((x, y, i + t))
    out.append((*points[-1], len(points) - 1.0))
    return out


def distances(mask):
    """How deep each pixel sits inside the shape."""
    d = {}
    order = sorted(mask, key=lambda p: (p[1], p[0]))
    for scan, steps in ((order, ((-1, 0), (0, -1), (-1, -1), (1, -1))), (order[::-1], ((1, 0), (0, 1), (1, 1), (-1, 1)))):
        for x, y in scan:
            best = d.get((x, y), 999.0)
            for dx, dy in steps:
                near = (x + dx, y + dy)
                best = min(best, (d.get(near, 999.0) if near in mask else 0.0) + (1.0 if not dx or not dy else 1.414))
            d[x, y] = best
    return d


class Art(Canvas):
    def paste(self, pixels, outline=2, ink=INK):
        """Lay a shape over what is already there, with an ink line around it."""
        span = range(-outline, outline + 1)
        for x, y in pixels:
            for dx in span:
                for dy in span:
                    if abs(dx) + abs(dy) <= outline and (x + dx, y + dy) not in pixels:
                        self.px[x + dx, y + dy] = ink
        self.px.update(pixels)

    def rounded(self, mask, palette, depth=6, tone=0.0, outline=2, fall=0.0):
        """Shade any shape as if its edges were rounded off, lit from the upper left."""
        d = distances(mask)

        def height(x, y):
            inset = min(d.get((x, y), 0.0), depth)
            return math.sqrt(max(0.0, depth * depth - (depth - inset) ** 2))

        low, high = min(y for _, y in mask), max(y for _, y in mask)
        pixels = {}
        for x, y in mask:
            nx = -(height(x + 2, y) - height(x - 2, y)) / 4
            ny = -(height(x, y + 2) - height(x, y - 2)) / 4
            light = (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / math.sqrt(nx * nx + ny * ny + 1)
            level = .2 + .68 * max(0.0, light) + tone - fall * (y - low) / max(1, high - low)
            pixels[x, y] = shade(level, palette)
        self.paste(pixels, outline)
        return pixels

    def flat(self, mask, color, outline=1, ink=INK):
        self.paste(dict.fromkeys(mask, color), outline, ink)

    def paint(self, mask, color, alpha=1.0, only=True):
        """Colour detail on top of a shape without giving it an outline."""
        for p in mask:
            if p in self.px:
                if self.px[p] != INK:
                    self.px[p] = mix(self.px[p], color, alpha)
            elif not only:
                self.px[p] = color

    def tube(self, points, radii, palette, outline=2, tone=0.0, color=None):
        """A tapering round body along a curve. `color` may repaint a pixel from (level, length, side, x, y)."""
        best, length, last = {}, 0.0, None
        for x, y, at in curve(points):
            i = min(int(at), len(radii) - 2)
            r = radii[i] + (radii[i + 1] - radii[i]) * (at - i)
            if last:
                length += math.dist(last[:2], (x, y))
                tx, ty = x - last[0], y - last[1]
            else:
                tx, ty = points[1][0] - x, points[1][1] - y
            size = math.hypot(tx, ty) or 1.0
            last = (x, y)
            for py in range(int(y - r) - 1, int(y + r) + 2):
                for px in range(int(x - r) - 1, int(x + r) + 2):
                    ratio = math.hypot(px - x, py - y) / max(r, .5)
                    if ratio <= 1 and ((px, py) not in best or ratio < best[px, py][0]):
                        side = (tx * (py - y) - ty * (px - x)) / size / max(r, .5)
                        best[px, py] = (ratio, (px - x) / max(r, .5), (py - y) / max(r, .5), length, side)
        pixels = {}
        for (x, y), (_, nx, ny, s, side) in best.items():
            nz = math.sqrt(max(0.0, 1 - min(1.0, nx * nx + ny * ny)))
            level = .24 + .66 * max(0.0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) + tone
            pixels[x, y] = color(level, s, side, x, y) if color else shade(level, palette)
        self.paste(pixels, outline)
        return pixels

    def stroke(self, points, color, width=2, dash=None, outline=1, only=False):
        """A line, optionally dashed. `dash` is (drawn, skipped) in pixels."""
        mask, length, last = set(), 0.0, None
        for x, y, _ in curve(points, .4):
            length += math.dist(last, (x, y)) if last else 0.0
            last = (x, y)
            if dash and length % sum(dash) >= dash[0]:
                continue
            x0, y0 = round(x - width / 2), round(y - width / 2)
            mask.update((x0 + i, y0 + j) for i in range(width) for j in range(width))
        if only:
            self.paint(mask, color)
        elif outline:
            self.flat(mask, color, outline)
        else:
            self.paint(mask, color, only=False)
        return mask


# ---------------------------------------------------------------- the storm

def puffs(c, circles, palette=CLOUD, outline=2):
    """A cloud: overlapping balls under one outline, each casting a soft edge on the ones behind."""
    pixels = {}
    for cx, cy, r, tone in circles:
        ball = ellipse(cx, cy, r, r)
        for x, y in ellipse(cx + 1, cy + 2, r + 1.6, r + 1.6) - ball:
            if (x, y) in pixels:
                pixels[x, y] = palette[max(0, palette.index(pixels[x, y]) - 2)]
        for x, y in ball:
            nx, ny = (x - cx) / r, (y - cy) / r
            nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny))
            level = .25 + .62 * max(0.0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) + tone
            pixels[x, y] = shade(level, palette)
    c.paste(pixels, outline)


def scrap(c, cx, cy, w, h, turn, route, dots=()):
    """A torn piece of the travel map carrying part of the route."""
    cos, sin = math.cos(turn), math.sin(turn)

    def at(u, v):
        return cx + u * cos - v * sin, cy + u * sin + v * cos

    a, b = w / 2, h / 2
    edge = [(-a, -b), (-a * .3, -b * .8), (a * .2, -b * 1.05), (a, -b * .9), (a * .82, -b * .15), (a * 1.02, b),
            (a * .25, b * .78), (-a * .35, b * 1.04), (-a, b * .86), (-a * .8, b * .1)]
    paper = poly(*[at(u, v) for u, v in edge])
    c.rounded(paper, PARCH, depth=3, tone=.06)
    c.stroke([at(u * a, v * b) for u, v in route], CORAL, 2, dash=(3, 2), only=True)
    for u, v in dots:
        c.paint(ellipse(*at(u * a, v * b), 2, 2), (84, 40, 62))


def bolt(c, points, width=5):
    """A forked flash: a wide gold blade that narrows to a point, with a white heart."""
    left, right = [], []
    for i, (x, y) in enumerate(points):
        w = width * (1 - i / (len(points) - 1)) + .2
        left.append((x - w, y))
        right.append((x + w, y))
    c.flat(poly(*left, *right[::-1]), SPARK[1], 2)
    c.stroke(points[:3], SPARK[3], 2, only=True)


def storm(path):
    """An anvil-headed thundercloud on a twister. Three runs leave one spark, and no two end alike."""
    c = Art(156, 168, 3)

    def billow(cx, cy, rx, ry, light=4, dark=1):
        """A crease inside the cloud: lit along its top, shaded just above on the cloud behind."""
        for deg in range(150, 361, 2):
            a = math.radians(deg)
            x, y = cx + rx * math.cos(a), cy + ry * math.sin(a)
            c.paint({(round(x), round(y)), (round(x), round(y) + 1)}, CLOUD[light])
            c.paint({(round(x), round(y) - 1), (round(x), round(y) - 2)}, CLOUD[dark])

    # The funnel it rides, banded so it reads as spinning.
    def bands(level, s, side, x, y):
        turn = (s + side * 13 + math.sin(side * 2.6) * 3) % 17
        level += -.24 if turn < 5 else .14 if turn < 7 else 0
        return shade(level - min(.14, s / 750), CLOUD)

    c.tube([(84, 66), (96, 92), (80, 112), (98, 132), (80, 150), (92, 165)], [34, 23, 15, 10, 6, 2], CLOUD,
           color=bands)

    # Far arm raised, with the flash in its fist.
    c.tube([(108, 68), (128, 82), (142, 70), (138, 48)], [13, 10, 9, 8], CLOUD, tone=-.12)
    bolt(c, [(139, 52), (150, 76), (137, 82), (149, 100), (132, 128)], 6)
    c.rounded(ellipse(138, 46, 10, 10), CLOUD, depth=8, tone=-.02)

    # The anvil: a wide flat shelf of cloud, torn off downwind.
    anvil = poly((6, 17), (17, 8), (40, 5), (70, 8), (96, 3), (128, 6), (152, 3), (146, 12), (154, 17), (138, 22),
                 (148, 29), (120, 30), (106, 42), (52, 42), (38, 28), (16, 27))
    for x, y, rx, ry in ((28, 16, 16, 10), (52, 15, 18, 12), (80, 17, 25, 17), (108, 14, 19, 12), (128, 15, 16, 9)):
        anvil |= ellipse(x, y, rx, ry)
    c.rounded(anvil, CLOUD, depth=10, tone=.05)
    for x, y, rx, ry in ((30, 24, 15, 9), (52, 25, 16, 11), (82, 24, 23, 17), (112, 24, 18, 12), (134, 19, 13, 7)):
        billow(x, y, rx, ry)

    # The near arm, thrust out from under the head toward the hero.
    c.tube([(64, 78), (42, 82), (28, 74), (19, 84)], [13, 9, 7, 6.5], CLOUD, tone=.08)
    c.rounded(ellipse(19, 86, 9, 8), CLOUD, depth=7, tone=.16)

    # The head, hanging low and forward under its own weight.
    lobes = ((82, 50, 40, 28), (50, 56, 22, 19), (112, 54, 21, 18), (68, 74, 24, 15), (98, 72, 22, 16))
    head = set()
    for x, y, rx, ry in lobes:
        head |= ellipse(x, y, rx, ry)
    c.rounded(head, CLOUD, depth=17, tone=.04)
    for x, y, rx, ry in ((46, 53, 18, 15), (114, 50, 17, 13), (82, 38, 27, 13)):
        billow(x, y, rx, ry, 5 if x < 90 else 4)
    billow(106, 76, 14, 9)

    # Heavy brow, burning eyes and a jagged mouth full of weather, all looking left.
    socket = poly((42, 46), (64, 54), (74, 52), (100, 43), (99, 58), (84, 65), (72, 59), (66, 60), (54, 64), (44, 57))
    c.flat(socket, (24, 17, 50), 2)
    for points, core in (([(46, 49), (64, 56), (61, 61), (50, 60)], [(52, 54), (61, 57), (59, 59), (54, 58)]),
                         ([(77, 56), (96, 47), (94, 58), (81, 63)], [(82, 56), (91, 51), (90, 56), (84, 59)])):
        c.flat(poly(*points), GLOW[2], 1, GLOW[0])
        c.paint(poly(*core), GLOW[3])
    c.rounded(poly((36, 40), (58, 45), (72, 55), (68, 59), (54, 52), (40, 49)), CLOUD, depth=4, tone=.3)
    c.rounded(poly((73, 53), (84, 43), (104, 36), (103, 45), (88, 51), (76, 59)), CLOUD, depth=4, tone=.22)
    mouth = poly((44, 68), (55, 74), (63, 68), (70, 76), (78, 69), (85, 75), (93, 68), (105, 62),
                 (99, 80), (89, 80), (81, 90), (72, 82), (64, 87), (56, 80), (48, 79))
    c.flat(mouth, (24, 17, 50), 2)
    c.paint(poly((51, 76), (62, 79), (70, 77), (80, 82), (95, 74), (89, 79), (81, 88), (72, 80), (64, 85), (56, 78)),
            GLOW[0])
    c.paint(poly((62, 82), (70, 80), (77, 83), (86, 80), (81, 87), (72, 81), (64, 85)), GLOW[1])
    c.paint(poly((77, 84), (82, 82), (84, 83), (81, 87)), GLOW[3])


    # What is left of the travel map, caught in the spin.
    sheet = poly((110, 98), (121, 102), (131, 96), (146, 101), (142, 110), (147, 122), (136, 119), (127, 125),
                 (116, 120), (108, 123), (112, 112))
    c.flat(sheet, PARCH[3], 2)
    c.paint(poly((129, 90), (150, 90), (150, 130), (127, 130)) & sheet, PARCH[2])
    c.paint({(x, y) for x, y in sheet if (x, y - 1) not in sheet or (x - 1, y) not in sheet}, PARCH[4])
    c.stroke([(115, 116), (122, 106), (130, 112), (138, 105)], CORAL, 2, dash=(3, 2), only=True)
    for k in range(-2, 3):
        c.paint({(139 + k, 105 + k), (139 + k, 105 - k), (140 + k, 105 + k), (140 + k, 105 - k)} & sheet, CORAL)

    # One spark, three runs, three different endings.
    origin = (17, 91)
    for points, color in (([origin, (6, 80), (13, 64), (7, 45)], SPARK[2]),
                          ([origin, (7, 100), (17, 110), (9, 123)], (250, 112, 108)),
                          ([origin, (33, 98), (27, 115), (45, 122)], GLOW[2])):
        c.stroke(points, color, 3, dash=(6, 3), outline=2)
        x, y = points[-1]
        cross = {(x + i + k, y + i) for i in range(-4, 5) for k in (0, 1)}
        cross |= {(x + i + k, y - i) for i in range(-4, 5) for k in (0, 1)}
        c.flat(cross, color, 2)
    c.flat(poly((17, 79), (20, 88), (29, 91), (20, 94), (17, 103), (14, 94), (5, 91), (14, 88)), (255, 252, 214), 2)
    c.paint(ellipse(17, 91, 2.5, 2.5), SPARK[1])
    c.save(path)


def vane(path):
    c = Art(156, 116, 4)
    # A stone foot under the plate.
    c.rounded(ellipse(75, 108, 40, 7), SLATE, depth=5, tone=-.08)
    c.rounded(poly((60, 82), (90, 82), (87, 106), (63, 106)), SLATE, depth=8, tone=.0)
    c.rounded(ellipse(75, 107, 20, 4.5), SLATE, depth=3, tone=.06)
    c.rounded(ellipse(75, 91, 17, 4), SLATE, depth=3, tone=.04)
    # The plate, polished until the whole road shows: copper rim, pale face.
    c.rounded(ellipse(75, 77, 71, 19), COPPER, depth=5, tone=-.10)
    c.rounded(ellipse(75, 73, 71, 19), COPPER, depth=5, tone=.03)
    face = ellipse(75, 73, 63, 14.5)
    c.flat(face, PARCH[3], 1, COPPER[1])
    c.paint(ellipse(66, 69, 42, 8) & face, PARCH[4])
    c.stroke([(84, 58), (92, 66), (86, 74), (95, 81), (92, 87)], (104, 176, 196), 3, only=True)
    for x, y in ((34, 68), (45, 65), (112, 83)):
        c.paint(poly((x - 7, y + 4), (x, y - 5), (x + 7, y + 4)), PATINA[1])
        c.paint(poly((x - 3, y - 1), (x, y - 5), (x + 3, y - 1)), PATINA[2])
    road = [(24, 77), (42, 83), (62, 79), (78, 70), (96, 72), (113, 67), (124, 69)]
    c.stroke(road, CORAL, 3, dash=(5, 3), only=True)
    c.flat(ellipse(24, 77, 4, 3), CORAL, 1)
    c.gem(126, 69, 4, SPARK[2], True)
    for x, y in ((16, 73), (33, 86), (75, 90), (118, 86), (134, 72)):
        c.gem(x, y, 1, COPPER[4], False)

    # The vane, standing quite still above it.
    c.rounded(ellipse(104, 64, 9, 4), COPPER, depth=3, tone=.02)
    c.rounded(poly((101, 18), (108, 18), (108, 63), (101, 63)), COPPER, depth=4)
    c.rounded(poly((84, 45), (125, 45), (125, 49), (84, 49)), COPPER, depth=3)
    for x in (83, 126):
        c.rounded(ellipse(x, 47, 4.5, 4.5), COPPER, depth=4, tone=.05)
    c.rounded(ellipse(104.5, 47, 6, 6), PATINA, depth=5, tone=.05)
    arrow = poly((62, 29), (83, 16), (83, 25), (120, 25), (132, 15), (150, 15), (141, 29),
                 (150, 43), (132, 43), (120, 33), (83, 33), (83, 42))
    c.rounded(arrow, COPPER, depth=5, tone=.04)
    for x in (128, 135):
        c.stroke([(x, 20), (x + 6, 29), (x, 38)], COPPER[1], 2, only=True)
    c.rounded(ellipse(104.5, 29, 7, 7), COPPER, depth=6, tone=.06)
    c.gem(104, 29, 3, GLOW[2], True)
    # A copper wren asleep on top: nothing is stirring.
    c.rounded(poly((109, 11), (122, 2), (124, 6), (115, 16)), COPPER, depth=3, tone=-.02)
    c.rounded(ellipse(106, 12, 9, 6.5), COPPER, depth=5, tone=.08)
    c.rounded(ellipse(99, 8, 5.5, 5.5), COPPER, depth=4, tone=.10)
    c.flat(poly((95, 7), (89, 10), (95, 11)), SPARK[1], 1)
    c.paint({(96, 7), (97, 8), (98, 8), (99, 7)}, INK)
    c.paint(ellipse(108, 12, 6, 3), PATINA[2], .85)
    c.stroke([(103, 13), (108, 15), (114, 13)], PATINA[0], 1, only=True)

    # Grass has had time to come up around the foot.
    for x, y, h in ((30, 110, 9), (38, 112, 6), (118, 111, 10), (126, 113, 6), (48, 113, 5)):
        for dx, lean, tall in ((-3, -3, h * .7), (0, 0, h), (3, 3, h * .65)):
            c.stroke([(x + dx, y), (x + dx + lean * .4, y - tall * .6), (x + dx + lean, y - tall)], LEAF[3], 2)
    c.save(path)


# ---------------------------------------------------------------- the tide

def scales(level, s, side, x, y):
    """Blue-green back with rows of scales, and a ridged cream belly on the inner side."""
    if side > .36:
        if s % 9 < 2:
            level -= .26
        return shade(level + .02, BELLY)
    if side > .24:
        return SEA[1]
    row = int((side + 1) * 4.2)
    cell = (s + row % 2 * 4.5) % 9
    if cell < 1.6 and side > -.8:
        level -= .17
    elif cell < 3.4 and side > -.5:
        level += .07
    return shade(level, SEA)


def mix_point(a, b, t):
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def fin(c, points, radii, size, every, start, stop):
    """A sail of skin on barbed rays along the back of a body. Draw it before the body."""
    samples = curve(points, .5)
    length, marks = 0.0, []
    for i in range(1, len(samples) - 1):
        x, y, at = samples[i]
        length += math.dist(samples[i - 1][:2], (x, y))
        if start <= length <= stop:
            k = min(int(at), len(radii) - 2)
            r = radii[k] + (radii[k + 1] - radii[k]) * (at - k)
            tx, ty = samples[i + 1][0] - samples[i - 1][0], samples[i + 1][1] - samples[i - 1][1]
            norm = math.hypot(tx, ty) or 1
            marks.append((x, y, tx / norm, ty / norm, ty / norm, -tx / norm, r, length))

    def out(mark, extra, back=0.0):
        x, y, tx, ty, nx, ny, r, _ = mark
        return x + nx * (r + extra) + tx * back, y + ny * (r + extra) + ty * back

    base = [out(m, -5) for m in marks[::6]]
    edge, rays, due = [], [], start
    for i, mark in enumerate(marks):
        if mark[7] >= due:
            fade = .65 + .35 * math.sin(math.pi * (mark[7] - start) / max(1, stop - start))
            tip = out(mark, size * fade, every * .45)
            rays.append((out(mark, -4), tip))
            edge += [out(mark, size * .3, -every * .15), tip]
            due += every
    if not rays:
        return
    edge.append(out(marks[-1], 0))
    c.rounded(poly(*base, *edge[::-1]), FIN, depth=4, tone=0)
    for a, b in rays:
        c.stroke([a, mix_point(a, b, .92)], FIN[4], 1, only=True)
        c.stroke([(a[0] + 2, a[1] + 1), mix_point(a, (b[0] + 2, b[1] + 1), .8)], FIN[1], 1, only=True)


def swell(c, top, crests, tone=0.0, floor=167):
    """A heave of water with foam along the lip. `crests` are (x, height, width)."""
    pixels = {}
    for x in range(2, 154):
        y = top + 2 * math.sin(x / 7)
        for cx, h, w in crests:
            y -= h * max(0.0, 1 - ((x - cx) / w) ** 2) ** 1.6
        near = min(x - 2, 153 - x)
        round_off = max(0, 16 - near) ** 2 / 14
        lip = round(y + round_off)
        for row in range(lip, round(floor - round_off * .6)):
            depth = row - lip
            level = .62 - depth / 46 + tone
            if depth < 3:
                pixels[x, row] = FOAM[3] if (x // 3) % 4 else FOAM[2]
            elif depth < 5:
                pixels[x, row] = FOAM[1]
            else:
                if (depth + round(3 * math.sin(x / 9 + depth / 11))) % 11 < 2 and (x + depth * 3) % 37 < 27:
                    level += .2
                pixels[x, row] = shade(level, WATER)
    c.paste(pixels, 2)


def breaker(c, points, radii):
    """A curling wave with a white outer lip."""
    def water(level, s, side, x, y):
        if side < -.45:
            return FOAM[3] if (s % 9) > 3 else FOAM[2]
        if side < -.15:
            return FOAM[1]
        return shade(level - .12 + (.18 if (s + side * 6) % 9 < 2 else 0), WATER)

    c.tube(points, radii, WATER, color=water)


def smooth(*points):
    """A filled shape with a rounded outline through the points."""
    return poly(*[(x, y) for x, y, _ in curve([*points, points[0]], 1.5)])


def fang(c, left, right, tip):
    c.rounded(poly(left, right, tip), BONE, depth=3, tone=.16, outline=2)


def tide(path):
    """A sea serpent's head with its jaws wide, drinking the tide in one long spiral."""
    c = Art(156, 168, 5)

    # The neck arches up behind the head and plunges back into the sea.
    neck = [(78, 46), (108, 38), (128, 58), (127, 86), (112, 110), (106, 134), (118, 164)]
    radii = [22, 18, 16, 15, 16, 19, 18]
    fin(c, neck, radii, 12, 11, 14, 150)
    c.tube(neck, radii, SEA, color=scales)

    # A frill of spines flaring from behind the skull.
    for points in ([(78, 26), (104, 3), (101, 22)], [(88, 32), (127, 10), (112, 36)], [(94, 46), (134, 34), (108, 56)],
                   [(94, 60), (122, 76), (100, 74)]):
        c.rounded(poly(*points), FIN, depth=4, tone=.02)
        c.stroke([points[0], points[1]], FIN[4], 1, only=True)

    # Inside the mouth: dark, with the water winding down the throat.
    gullet = smooth((10, 50), (44, 46), (80, 48), (100, 62), (90, 80), (62, 96), (34, 106), (20, 92), (14, 68))
    c.flat(gullet, (12, 14, 38), 2)
    pool = {}
    for x, y in gullet:
        dx, dy = x - 70, (y - 68) * 1.15
        r, a = math.hypot(dx, dy), math.atan2(dy, dx)
        if r < 26:
            arm = (a / math.tau * 3 + r / 11) % 1
            if r < 5:
                pool[x, y] = (6, 6, 20)
            elif arm < .2:
                pool[x, y] = mix(WATER[2], FOAM[2], r / 28)
            elif arm < .5:
                pool[x, y] = mix((10, 14, 40), WATER[3], r / 28)
    c.px.update(pool)

    # The stream of the tide, hauled up out of the sea and into him.
    def stream(level, s, side, x, y):
        band = (s + side * 9 + 3 * math.sin(s / 6)) % 13
        if band < 2.5:
            return FOAM[3]
        if band < 5:
            return FOAM[1]
        return shade(level + .06 - (.18 if side > .45 else 0), WATER)

    c.tube([(20, 164), (5, 132), (8, 100), (24, 80), (46, 73), (66, 68)], [12, 10, 9, 8, 6, 2.5], WATER, color=stream)

    # Lower jaw, dropped as far as it goes, with a pale ridged chin.
    jaw = smooth((100, 58), (102, 74), (92, 92), (72, 108), (48, 117), (28, 116), (17, 108), (16, 98), (27, 99),
                 (44, 96), (64, 87), (80, 76), (88, 64))
    c.rounded(jaw, SEA, depth=9, tone=.02)
    chin = smooth((96, 86), (76, 106), (50, 117), (28, 116), (20, 110), (38, 108), (60, 102), (80, 92), (94, 78))
    c.paint(chin & jaw, BELLY[3])
    for k in range(6):
        x = 30 + k * 11
        c.paint({(x + (j // 2), 98 + j) for j in range(22)} & chin & jaw, BELLY[1])
    for left, right, tip in (((18, 98), (30, 100), (22, 80)), ((35, 98), (44, 95), (39, 84)),
                             ((48, 95), (57, 91), (51, 79)), ((62, 88), (70, 84), (64, 74)),
                             ((74, 81), (81, 75), (74, 67))):
        fang(c, left, right, tip)

    # Skull and upper jaw.
    skull = smooth((5, 46), (9, 33), (21, 27), (36, 28), (47, 16), (66, 9), (85, 12), (101, 24), (109, 44),
                   (104, 60), (94, 67), (84, 56), (66, 49), (45, 50), (27, 54), (12, 58))
    c.rounded(skull, SEA, depth=14, tone=.05)
    lip = smooth((6, 48), (14, 55), (30, 51), (48, 47), (68, 46), (86, 53), (94, 64), (82, 56), (64, 49), (45, 50),
                 (27, 54), (12, 58))
    c.paint(lip & skull, SEA[1])
    for k, (x, y) in enumerate(((48, 36), (58, 40), (88, 26), (96, 36), (90, 46), (80, 40), (38, 39), (100, 48),
                                (70, 41), (28, 36))):
        c.paint({(x - 3, y), (x - 2, y + 1), (x - 1, y + 2), (x, y + 2), (x + 1, y + 2), (x + 2, y + 1), (x + 3, y)}
                & skull, SEA[1])
        c.paint({(x - 2, y - 1), (x - 1, y), (x, y), (x + 1, y)} & skull, SEA[4])
    # Snout ridge and nostril.
    c.rounded(smooth((8, 33), (18, 26), (29, 29), (24, 37), (13, 38)), SEA, depth=5, tone=.16, outline=1)
    c.flat(ellipse(17, 32, 3, 2, -.4), INK, 0)
    for left, right, tip in (((9, 55), (20, 53), (13, 74)), ((24, 51), (32, 49), (27, 61)),
                             ((37, 49), (47, 48), (40, 66)), ((52, 48), (60, 48), (55, 59)),
                             ((65, 48), (74, 51), (67, 62)), ((78, 52), (86, 57), (78, 63))):
        fang(c, left, right, tip)

    # One cold golden eye under a ridge of horn.
    c.flat(ellipse(66, 30, 15, 12, -.15), (10, 22, 34), 1)
    c.flat(ellipse(65, 31, 12, 9, -.15), SPARK[1], 1)
    c.paint(ellipse(63, 30, 8, 6, -.15), SPARK[2])
    c.paint(poly((59, 24), (63, 24), (61, 38), (57, 38)), INK)
    c.paint(ellipse(56, 28, 1.6, 1.6), SPARK[3])
    brow = poly((43, 19), (58, 17), (74, 22), (96, 6), (89, 26), (80, 33), (64, 27), (49, 26))
    c.rounded(brow, SEA, depth=5, tone=.2)
    c.stroke([(49, 27), (64, 28), (80, 34)], INK, 2, only=True)

    # Whiskers streaming from the snout and chin.
    for points, widths in (([(10, 40), (3, 32), (5, 21), (13, 17), (18, 21)], [3, 2.4, 1.8, 1.3, .8]),
                           ([(34, 116), (30, 130), (40, 137), (50, 132)], [3, 2.2, 1.5, .8])):
        c.tube(points, widths, FIN, outline=2, tone=.14)

    # The sea pulled up around him.
    swell(c, 136, [(30, 10, 20), (74, 6, 18), (112, 10, 22), (138, 14, 18)])
    breaker(c, [(140, 150), (139, 128), (131, 119), (121, 121), (119, 128), (125, 129)], [8, 7, 6, 4, 2.6, 1.4])
    swell(c, 152, [(42, 8, 24), (92, 12, 22), (134, 6, 16)], tone=-.08)
    breaker(c, [(58, 162), (66, 146), (78, 143), (86, 149), (80, 153)], [7, 6, 4.5, 2.8, 1.4])
    breaker(c, [(6, 160), (8, 144), (18, 137), (28, 141), (25, 147)], [8, 7, 5, 3, 1.4])
    for x, y in ((6, 84), (15, 71), (40, 126), (96, 122), (148, 108), (4, 120), (33, 68), (50, 76)):
        c.flat({(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1), (x, y - 1)}, FOAM[2], 1)
    c.save(path)


def ring_band(c, cx, cy, rx, ry, thick, palette, tone=0.0):
    """One turn of rope seen from a little above: only the near side shows."""
    points = [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in [i / 10 * math.pi for i in range(11)]]

    def twist(level, s, side, x, y):
        return shade(level + tone - (.3 if (s + side * 2.5) % 5 < 1.5 else 0), palette)

    c.tube(points, [thick / 2] * len(points), palette, outline=1, color=twist)


def quay(path):
    c = Art(156, 116, 6)
    # Calm water: long flat bands, nothing breaking the surface.
    water = {}
    for y in range(86, 115):
        k = (y - 100) / 15
        half = 76 * math.sqrt(max(0.0, 1 - k * k * .82))
        inset = (0, 3, 1, 5, 2)[y % 5]
        for x in range(int(78 - half) + inset, int(78 + half) - inset):
            water[x, y] = shade(.72 - (y - 86) / 46 - (.16 if y % 4 == 3 else 0), WATER)
    c.paste(water, 1, WATER[0])

    # A small stone quay to stand on.
    c.rounded(poly((14, 72), (96, 72), (96, 97), (14, 97)), SLATE, depth=4, tone=-.14)
    for row, y in enumerate((73, 81, 89)):
        x = 14 - row % 2 * 9
        while x < 96:
            stone = poly((max(15, x + 1), y), (min(95, x + 19), y), (min(95, x + 19), y + 6), (max(15, x + 1), y + 6))
            if len(stone) > 12:
                c.rounded(stone, SLATE, depth=3, tone=-.04 - row * .05, outline=1)
            x += 20
    c.rounded(poly((8, 65), (102, 65), (102, 73), (8, 73)), SLATE, depth=3, tone=.10)
    for x in range(30, 100, 24):
        c.stroke([(x, 66), (x, 72)], SLATE[1], 1, only=True)
    # Weed at the waterline.
    for x, h in ((18, 6), (23, 4), (52, 3), (80, 5), (86, 3)):
        c.stroke([(x, 95), (x + 1, 95 - h)], PATINA[1], 2, only=True)
    c.paint({(x, y) for x in range(14, 97) for y in (95, 96)}, PATINA[0])

    # The post: broad, iron banded, not going anywhere.
    c.rounded(poly((112, 20), (134, 20), (136, 99), (110, 99)), WOOD, depth=8, tone=.02)
    c.rounded(ellipse(123, 20, 11.5, 5), WOOD, depth=4, tone=.16)
    for k in (.66, .32):
        for x, y in ellipse(123, 20, 11.5 * k, 5 * k) - ellipse(123, 20, 11.5 * k - 1.5, 5 * k - 1):
            c.paint({(x, y)}, WOOD[2])
    for x, a, b in ((118, 32, 45), (129, 36, 48), (121, 82, 96), (131, 74, 90), (115, 76, 88), (117, 25, 28)):
        c.stroke([(x, a), (x, b)], WOOD[1], 1, only=True)
    for y in (30, 85):
        c.rounded(poly((109, y - 3), (137, y - 3), (137, y + 3), (109, y + 3)), SLATE, depth=3, tone=-.02)
        for x in (114, 123, 132):
            c.gem(x, y, 1, SLATE[5], False)
    # Rope: snug turns, a line to the quay and a coil left on the stones.
    for y in (50, 57, 64):
        ring_band(c, 123, y, 14, 4.5, 7, ROPE, .02)

    def twist(level, s, side, x, y):
        return shade(level - (.3 if (s + side * 2) % 5 < 1.5 else 0), ROPE)

    c.tube([(111, 64), (101, 76), (91, 72), (80, 65), (70, 63)], [2.6] * 5, ROPE, outline=1, color=twist)
    c.tube([(133, 65), (142, 76), (139, 88), (143, 96)], [2.6] * 4, ROPE, outline=1, color=twist)
    for rx, ry, cy in ((17, 4.5, 65), (13, 3.5, 62), (9, 2.6, 60)):
        loop = [(56 + rx * math.cos(a), cy + ry * math.sin(a)) for a in [i / 12 * 2 * math.pi for i in range(13)]]
        c.tube(loop, [2.4] * 13, ROPE, outline=1, color=twist)

    # Reflections lie straight under each thing, broken only by the bands of the water.
    for y in range(98, 114, 2):
        for x0, x1, color in ((112, 134, WOOD[2]), (18, 46, SLATE[2]), (56, 92, SLATE[2])):
            jog = (y // 2 % 3) - 1
            c.paint({(x, y) for x in range(x0 + jog + (y - 98) // 3, x1 + jog - (y - 98) // 3)}, color, .75)
    for x, y, w in ((4, 101, 8), (44, 108, 14), (96, 102, 12), (138, 106, 10), (74, 112, 9), (100, 110, 6),
                    (142, 93, 8), (99, 90, 8)):
        c.paint({(i, y) for i in range(x, x + w)}, WATER[5], .8)

    # A lantern on the quay, its light lying level on the water.
    c.rounded(poly((19, 61), (31, 61), (31, 65), (19, 65)), COPPER, depth=2)
    c.flat(poly((20, 49), (30, 49), (30, 61), (20, 61)), SPARK[1], 2)
    c.paint(poly((22, 51), (28, 51), (28, 59), (22, 59)), SPARK[2])
    c.paint(poly((24, 53), (26, 53), (26, 58), (24, 58)), SPARK[3])
    c.paint({(25, y) for y in range(49, 62)}, COPPER[1])
    c.rounded(poly((17, 49), (22, 43), (28, 43), (33, 49)), COPPER, depth=3, tone=.05)
    c.stroke([(22, 43), (25, 39), (28, 43)], COPPER[3], 1)
    for y in range(99, 114, 3):
        c.paint({(x, y) for x in range(21 + (y % 2) * 2, 30 - (y - 99) // 5)}, SPARK[1], .8)
    c.save(path)


# ---------------------------------------------------------------- the winter

def crystal(c, base, tip, half, tone=0.0, outline=2):
    """A spike of ice with a lit face and a shaded face."""
    (bx, by), (tx, ty) = base, tip
    length = math.dist(base, tip) or 1
    nx, ny = -(ty - by) / length, (tx - bx) / length
    if nx * LIGHT[0] + ny * LIGHT[1] < 0:
        nx, ny = -nx, -ny
    lit = (bx + nx * half + (tx - bx) * .3, by + ny * half + (ty - by) * .3)
    dim = (bx - nx * half + (tx - bx) * .3, by - ny * half + (ty - by) * .3)
    whole = poly((bx + nx * half * .7, by + ny * half * .7), lit, tip, dim, (bx - nx * half * .7, by - ny * half * .7))
    pixels = {}
    for x, y in whole:
        side = (x - bx) * nx + (y - by) * ny
        level = (.74 if side > 0 else .4) + tone
        if abs(side) < .8:
            level = .95 + tone
        pixels[x, y] = shade(level, ICE)
    c.paste(pixels, outline)


def sheaf(c, x, y):
    """A tiny bound sheaf of grain: one remembered harvest."""
    art = ("..o.o.o..",
           ".oo.o.oo.",
           "..ooooo..",
           "...ooo...",
           "...xxx...",
           "...ooo...",
           "..ooooo..",
           ".oo.o.oo.")
    for j, row in enumerate(art):
        for i, mark in enumerate(row):
            if mark != ".":
                color = WHEAT[0] if mark == "x" else WHEAT[2] if j < 1 else WHEAT[1]
                c.paint({(x + i - 4, y + j - 4)}, color)


def winter(path):
    c = Art(156, 168, 8)
    # A fan of ice behind him, like a throne he carries.
    for base, tip, half in (((48, 66), (8, 28), 8), ((54, 56), (30, 12), 7), ((104, 56), (124, 8), 7),
                            ((110, 66), (150, 34), 8), ((108, 78), (151, 70), 6)):
        crystal(c, base, tip, half, tone=-.16)

    # The great mantle, down to a hem of broken ice.
    robe = poly((48, 56), (106, 56), (124, 74), (130, 118), (146, 158), (134, 154), (130, 167), (116, 156),
                (104, 167), (92, 156), (78, 167), (64, 155), (50, 167), (40, 154), (26, 167), (22, 150),
                (12, 156), (30, 110), (34, 76))
    c.rounded(robe, ROBE, depth=16, fall=.14)
    for points in ([(50, 96), (42, 128), (34, 160)], [(64, 108), (60, 140), (64, 154)],
                   [(100, 98), (108, 130), (104, 164)], [(116, 92), (122, 126), (132, 152)]):
        c.stroke(points, ROBE[0], 3, only=True)
        c.stroke([(x - 3, y) for x, y in points], ROBE[4], 2, only=True)
    # A long frost stole down the front.
    stole = poly((68, 80), (92, 80), (96, 144), (86, 158), (78, 148), (70, 158), (64, 144))
    c.rounded(stole, ICE, depth=7, tone=-.08, fall=.18)
    for y in (100, 118, 136):
        c.paint(poly((80, y - 8), (86, y), (80, y + 8), (74, y)), ICE[1], .9)
        c.paint(poly((80, y - 4), (83, y), (80, y + 4), (77, y)), ICE[5], .9)

    # Staff: an hourglass with every grain already fallen.
    c.rounded(poly((129, 40), (135, 40), (135, 167), (129, 167)), LEATHER, depth=3, tone=.04)
    glass = poly((121, 17), (143, 17), (143, 21), (134, 30), (143, 39), (143, 44), (121, 44), (121, 39),
                 (130, 30), (121, 21))
    c.flat(glass, ICE[4], 2)
    c.paint(poly((123, 18), (141, 18), (133, 28), (131, 28)), ICE[2])
    c.paint(poly((131, 33), (133, 33), (141, 43), (123, 43)), SPARK[1])
    c.paint(poly((132, 35), (136, 41), (127, 42)), SPARK[2])
    c.paint({(123, y) for y in range(19, 23)} | {(124, y) for y in range(22, 25)}, ICE[5])
    for y in (14, 47):
        c.rounded(poly((118, y - 3), (146, y - 3), (146, y + 3), (118, y + 3)), COPPER, depth=3, tone=-.02)
    crystal(c, (132, 12), (132, 2), 5)
    # Sleeves, with the shoulders left for the fur to cover.
    c.tube([(104, 68), (123, 82), (128, 94)], [12, 11, 9], ROBE, tone=.08)
    c.tube([(52, 68), (30, 92), (28, 118), (36, 132)], [13, 12, 11, 10], ROBE, tone=.08)
    c.rounded(ellipse(130, 97, 10, 9), ICE, depth=6, tone=-.04)
    for y in (91, 96, 101):
        c.rounded(ellipse(133, y, 6, 2.8), ICE, depth=2.5, tone=.06, outline=1)
    c.rounded(poly((112, 82), (131, 75), (136, 88), (117, 95)), FUR, depth=4, tone=-.06)

    # Fur across the shoulders in ragged tufts, hung with icicles.
    for x, tall in ((35, 12), (48, 9), (104, 10), (120, 13)):
        crystal(c, (x, 72), (x + 1, 78 + tall), 3.5, outline=1)
    fur = poly((25, 68), (30, 58), (42, 52), (58, 54), (76, 60), (96, 53), (112, 52), (124, 58), (129, 69),
               (121, 68), (122, 80), (112, 73), (108, 83), (99, 73), (90, 81), (82, 71), (72, 80), (64, 72),
               (54, 82), (49, 72), (38, 82), (36, 70), (27, 76))
    c.rounded(fur, FUR, depth=7, tone=-.17)
    for x, y in ((37, 62), (48, 66), (59, 63), (92, 63), (103, 66), (115, 62), (42, 72), (110, 72)):
        c.stroke([(x, y - 3), (x + 2, y + 2)], FUR[1], 2, only=True)
    # Shoulder shards.
    crystal(c, (42, 62), (18, 46), 6)
    crystal(c, (48, 58), (38, 36), 5)
    crystal(c, (110, 60), (130, 56), 5, tone=-.06)

    # Head, drawn large so the face carries across the stage, and bent toward the book.
    def at(x, y):
        return 72 + (x - 73) * 1.28, 57 + (y - 46) * 1.28

    def shape(*points):
        return poly(*[at(*point) for point in points])

    c.rounded(ellipse(*at(73, 40), 24, 26), ICE, depth=14, tone=-.12)
    # Beard of icicles.
    beard = shape((53, 46), (64, 52), (73, 49), (82, 52), (93, 44), (96, 63), (91, 76), (88, 69), (84, 91),
                  (78, 77), (72, 102), (66, 81), (60, 93), (58, 74), (51, 81), (52, 62))
    c.rounded(beard, FUR, depth=8, tone=-.02, fall=.24)
    for points in ([(61, 58), (59, 74), (60, 85)], [(73, 60), (71, 78), (72, 93)], [(85, 56), (84, 70), (84, 81)]):
        c.stroke([at(*point) for point in points], FUR[1], 2, only=True)
    # A black hollow under the crown, and two cold lamps burning in it.
    c.flat(shape((53, 30), (73, 31), (93, 26), (93, 46), (85, 51), (76, 49), (72, 45), (68, 50), (58, 49), (53, 43)),
           (14, 14, 40), 2)
    for eye, core in (([(55, 37), (69, 43), (67, 48), (58, 46)], [(59, 41), (68, 45), (65, 47), (60, 44)]),
                      ([(76, 42), (90, 34), (89, 43), (79, 47)], [(78, 42), (86, 37), (85, 42), (79, 45)])):
        c.paint(shape(*eye), GLOW[1])
        c.paint(shape(*core), GLOW[3])
    c.rounded(shape((51, 29), (66, 34), (73, 42), (60, 39)), FUR, depth=3, tone=.06, outline=2)
    c.rounded(shape((73, 41), (81, 33), (96, 25), (88, 35)), FUR, depth=3, tone=.0, outline=2)
    c.rounded(shape((70, 42), (75, 42), (76, 56), (68, 56)), ICE, depth=3, tone=.12, outline=1)
    c.rounded(shape((71, 54), (60, 56), (47, 68), (50, 58), (59, 50), (68, 49), (72, 52), (82, 48), (92, 54),
                    (96, 66), (85, 57), (75, 57)), FUR, depth=4, tone=.1, outline=2)

    # Crown: five blades of ice.
    for base, tip, half, tone in (((60, 24), (39, 13), 5, -.04), ((88, 22), (108, 9), 5, -.1),
                                  ((66, 22), (57, 7), 5.5, 0), ((82, 21), (91, 6), 5.5, -.04),
                                  ((74, 22), (73, 4), 7, .04)):
        crystal(c, at(*base), at(*tip), half * 1.25, tone)
    c.rounded(shape((53, 21), (73, 27), (94, 18), (95, 28), (74, 34), (53, 29)), COPPER, depth=4, tone=-.02)
    gx, gy = at(73, 30)
    c.gem(round(gx), round(gy), 5, (188, 150, 255), True)

    # Near arm and the old ledger held up where he can dwell on it.
    c.rounded(poly((2, 76), (33, 83), (64, 75), (68, 112), (35, 121), (7, 113)), LEATHER, depth=4, tone=.02)
    left = poly((6, 76), (20, 74), (33, 84), (35, 116), (22, 109), (10, 109))
    right = poly((33, 84), (45, 74), (61, 74), (64, 109), (48, 109), (35, 116))
    c.rounded(left, PARCH, depth=5, tone=.04)
    c.rounded(right, PARCH, depth=5, tone=-.05)
    for x, y in ((14, 85), (25, 89), (15, 99), (26, 103), (44, 87), (55, 84), (45, 101), (56, 98)):
        sheaf(c, x, y)
    c.stroke([(34, 85), (35, 115)], PARCH[0], 1, only=True)
    # Rime creeping over the corners of pages nobody has turned in years.
    c.paint((left & poly((4, 72), (22, 72), (16, 78), (14, 76), (9, 86), (5, 82))), ICE[5])
    c.paint((right & poly((48, 74), (66, 72), (66, 92), (60, 82), (57, 84), (55, 78))), ICE[5])
    c.stroke([(52, 109), (53, 122), (50, 131)], CORAL, 3, outline=1)
    for x, tall in ((10, 8), (60, 8), (66, 5)):
        crystal(c, (x, 113), (x, 115 + tall), 2.5, outline=1)
    # His hand under the spine, fingers curled up over the edge.
    c.rounded(ellipse(35, 122, 13, 8), ICE, depth=6, tone=-.02)
    for x, y in ((25, 117), (31, 119), (38, 119), (44, 117)):
        c.rounded(ellipse(x, y, 3.4, 5), ICE, depth=3, tone=.08, outline=1)
    c.rounded(ellipse(20, 117, 3.6, 7, -.6), ICE, depth=3, tone=.1, outline=1)
    c.rounded(poly((23, 128), (47, 128), (50, 137), (20, 137)), FUR, depth=4, tone=-.04)

    # Snow that never stops.
    for i, (x, y) in enumerate(((13, 10), (27, 33), (5, 54), (148, 58), (140, 110), (152, 92), (10, 132),
                                (115, 26), (101, 35), (148, 134), (7, 96), (43, 4))):
        if i % 4:
            c.flat({(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)}, FUR[2], 1)
        else:
            c.flat({(x + d, y) for d in range(-2, 3)} | {(x, y + d) for d in range(-2, 3)}, FUR[4], 1)
    c.save(path)


def leaf(c, base, tip, width, tone=0.0, outline=2):
    (bx, by), (tx, ty) = base, tip
    length = math.dist(base, tip) or 1
    nx, ny = -(ty - by) / length, (tx - bx) / length
    if ny > 0:
        nx, ny = -nx, -ny
    steps = [i / 8 for i in range(9)]
    swell = [width * math.sin(math.pi * t ** .8) for t in steps]
    upper = [(bx + (tx - bx) * t + nx * w, by + (ty - by) * t + ny * w) for t, w in zip(steps, swell)]
    lower = [(bx + (tx - bx) * t - nx * w, by + (ty - by) * t - ny * w) for t, w in zip(steps, swell)]
    pixels = {}
    for x, y in poly(*upper, *lower[::-1]):
        side = (x - bx) * nx + (y - by) * ny
        level = (.76 if side > 0 else .46) + tone
        level += .12 * ((x - bx) * (tx - bx) + (y - by) * (ty - by)) / length / length
        pixels[x, y] = shade(level, LEAF)
    c.paste(pixels, outline)
    c.stroke([base, mix_point(base, tip, .72)], LEAF[1], 1, only=True)


BLOSSOM = [(112, 46, 94), (164, 72, 122), (214, 114, 152), (244, 164, 188), (255, 212, 222), (255, 246, 244)]


def bundle(c, x, y, h, spread):
    """Cut wheat tied and stood up: the harvest came in after all."""
    tie = y - h * .42
    for i in range(-3, 4):
        foot, top = (x + i * spread * .16, y), (x + i * spread * .36, y - h + abs(i) * h * .07)
        c.stroke([foot, (x + i * .7, tie), top], WHEAT[1 + (i + 3) % 2], 2, outline=1)
    for i in (-3, 3, -2, 2, -1, 1, 0):
        tx, ty = x + i * spread * .36, y - h + abs(i) * h * .07
        head = ellipse(tx, ty, 2.7, 5.4, i * .16)
        c.flat(head, WHEAT[2], 1)
        c.paint({(a, b) for a, b in head if a > tx + .4}, WHEAT[1])
        c.paint({(round(tx) - 1, round(ty) - 2), (round(tx) - 1, round(ty) - 1)}, SPARK[2])
    c.rounded(poly((x - 6, tie - 2), (x + 6, tie - 2), (x + 6, tie + 3), (x - 6, tie + 3)), COPPER, depth=3, outline=1)


def thaw(path):
    c = Art(156, 116, 9)
    # A young tree in full blossom, well clear of where the traveler stands.
    c.tube([(128, 104), (124, 84), (127, 66), (125, 44)], [6.5, 4.6, 3.6, 2.4], WOOD)
    c.tube([(126, 72), (112, 60), (106, 48)], [3.2, 2.4, 1.6], WOOD)
    c.tube([(126, 62), (139, 54), (144, 40)], [3, 2.2, 1.5], WOOD)
    clumps = ((108, 45, 11, 10), (144, 39, 9, 10), (113, 30, 10, 10), (136, 24, 12, 11), (123, 20, 14, 13),
              (130, 41, 13, 10), (140, 51, 9, 7))
    crown = set()
    for cx, cy, rx, ry in clumps:
        crown |= ellipse(cx, cy, rx, ry)
        for i in range(11):
            turn = i * math.tau / 11 + cx
            crown |= ellipse(cx + math.cos(turn) * rx, cy + math.sin(turn) * ry, 2.8, 2.8)
    c.rounded(crown, BLOSSOM, depth=12, tone=-.04, outline=2, fall=.16)
    for cx, cy, rx, ry in clumps:
        for i in range(26):
            turn = i * math.tau / 26
            at = (round(cx + math.cos(turn) * rx * .86), round(cy + math.sin(turn) * ry * .86))
            below = math.cos(turn) * .5 + math.sin(turn)
            if below > .35:
                c.paint({at, (at[0] + 1, at[1]), (at[0], at[1] + 1)}, BLOSSOM[1], .75)
            elif below < -.55:
                c.paint({at, (at[0] + 1, at[1]), (at[0], at[1] - 1)}, BLOSSOM[4], .85)
    for n, (x, y) in enumerate(((104, 42), (116, 24), (124, 12), (138, 19), (146, 36), (130, 34), (118, 40),
                                (137, 49), (110, 51), (129, 24), (118, 15), (142, 29), (108, 33), (124, 46))):
        petal = BLOSSOM[5] if n % 3 else BLOSSOM[4]
        c.paint({(x - 2, y), (x + 2, y), (x, y - 2), (x, y + 2), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1),
                 (x + 1, y + 1)}, petal)
        c.paint({(x, y)}, SPARK[1])
    leaf(c, (123, 80), (108, 72), 5.5, .04)
    leaf(c, (126, 76), (143, 70), 5.5, -.04)
    # The hill is green again, with a level crown to stand on.
    hill = c.rounded(poly((4, 112), (8, 101), (22, 89), (36, 76), (46, 65), (55, 62), (92, 62), (102, 66),
                          (112, 77), (132, 85), (147, 97), (152, 112)), LEAF, depth=14, tone=-.02, fall=.18)
    for x, y in ((20, 100), (40, 84), (52, 74), (90, 72), (104, 82), (116, 92), (134, 98), (60, 82), (82, 90),
                 (30, 92), (96, 92), (66, 68), (84, 68), (50, 96), (122, 104), (142, 106)):
        c.paint({(x - 2, y - 2), (x - 1, y - 1), (x, y), (x + 1, y - 1), (x + 2, y - 2), (x, y - 1), (x, y - 2),
                 (x, y - 3)}, LEAF[4])
        c.paint({(x - 2, y + 1), (x - 1, y + 1), (x, y + 1), (x + 1, y + 1), (x + 2, y + 1)}, LEAF[1])
    earth = {(x, y) for x, y in hill if y >= 107 + round(1.6 * math.sin(x / 4.0))}
    c.paint(earth, SOIL[3])
    c.paint({(x, y) for x, y in earth if (x, y - 1) not in earth}, SOIL[1])
    for x in range(48, 100, 7):
        for lean, tall in ((-2, 3), (0, 5), (2, 3)):
            c.stroke([(x, 63), (x + lean, 63 - tall)], LEAF[3], 1, outline=1)
    # Meltwater running off down the front instead of standing as ice.
    water, glint = set(), set()
    for x, y, _ in curve([(72, 68), (63, 79), (75, 91), (62, 102), (54, 113)], .4):
        r = .8 + 5 * max(0.0, (y - 68) / 45)
        water |= ellipse(x, y, r, max(.8, r * .6))
        glint.add((round(x - r * .45), round(y)))
    c.paint({(x + dx, y + dy) for x, y in water for dx in (-1, 0, 1) for dy in (-1, 0, 1)}, SOIL[2])
    c.paint(water, WATER[3])
    c.paint({(x, y) for x, y in water if (x - 1, y) not in water or (x - 2, y) not in water}, WATER[4])
    c.paint({(x, y) for x, y in glint if y % 9 < 5}, WATER[5])
    # The wheat is standing on the left.
    bundle(c, 37, 95, 34, 17)
    bundle(c, 20, 109, 38, 19)
    # The frost crown lies where it fell, its blades thawing into a puddle.
    c.flat(ellipse(101, 109, 23, 5), WATER[3], 1)
    c.paint(ellipse(94, 109, 9, 1.6), WATER[5])
    for base, tip, half in (((87, 100), (80, 86), 3.6), ((95, 98), (93, 82), 4.4), ((104, 97), (108, 86), 3.6),
                            ((111, 95), (120, 89), 2.8)):
        (bx, by), (tx, ty) = base, tip
        blade = poly((bx - half, by + 1), (tx, ty), (bx + half, by + 1))
        c.rounded(blade, ICE, depth=3, tone=.14, outline=1)
        c.paint({(a, b) for a, b in blade if a < bx + (tx - bx) * (by - b) / max(1, by - ty)}, ICE[5], .5)
    c.rounded(poly((83, 98), (98, 101), (114, 93), (116, 101), (100, 110), (84, 106)), COPPER, depth=4, tone=.04)
    c.gem(99, 104, 3, (188, 150, 255), True)
    for x, y in ((81, 92), (118, 96), (112, 104)):
        c.paint({(x, y), (x, y + 1), (x, y + 2), (x - 1, y + 2), (x + 1, y + 2), (x, y + 3)}, ICE[4], only=False)
    # The last scraps of snow, and the first colour of the year.
    c.rounded(ellipse(141, 111, 10, 3), FUR, depth=2, tone=.12, outline=1)
    for x, y, petal in ((46, 92, FUR[4]), (43, 108, SPARK[2]), (88, 80, (250, 150, 180)), (103, 71, SPARK[2]),
                        (131, 94, FUR[4]), (146, 104, (250, 150, 180)), (81, 104, FUR[4]), (50, 70, SPARK[2])):
        c.stroke([(x, y), (x, y + 4)], LEAF[1], 1, outline=1)
        c.flat({(x - 2, y - 1), (x - 2, y), (x + 2, y - 1), (x + 2, y), (x - 1, y - 2), (x, y - 2), (x + 1, y - 2),
                (x - 1, y + 1), (x, y + 1), (x + 1, y + 1), (x - 1, y), (x + 1, y), (x, y - 1)}, petal, 1)
        c.paint({(x, y)}, SPARK[0])
    for x, y in ((99, 61), (149, 62), (102, 24), (150, 82), (97, 40)):
        c.paint({(x, y), (x + 1, y), (x + 1, y + 1)}, BLOSSOM[3], only=False)
    c.save(path)


if __name__ == "__main__":
    out = Path(sys.argv[1]) / "foes"
    for name, draw in (("storm", storm), ("storm-fallen", vane), ("tide-eater", tide), ("tide-eater-fallen", quay),
                       ("winter", winter), ("winter-fallen", thaw)):
        draw(out / (name + ".webp"))
