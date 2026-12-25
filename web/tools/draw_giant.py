"""Draw the Vanishing Giant and the staircase he becomes, as pixel art."""

import math
import random
import sys
from pathlib import Path

from PIL import Image

INK = (17, 14, 34)
STONE = [(38, 38, 70), (56, 60, 98), (79, 88, 129), (109, 122, 160), (148, 162, 190), (193, 204, 217)]
MOSS = [(24, 62, 58), (38, 92, 74), (72, 134, 92), (126, 178, 108)]
RUNE = [(255, 246, 200), (255, 211, 110), (232, 150, 70), (150, 84, 70), (84, 56, 78), (52, 46, 80), (44, 42, 76), (40, 40, 72)]
LIGHT = (-0.55, -0.62, 0.56)


def shade(level, palette):
    return palette[max(0, min(len(palette) - 1, int(level * len(palette))))]


class Canvas:
    def __init__(self, width, height, seed):
        self.w, self.h = width, height
        self.px = {}
        self.rng = random.Random(seed)

    def boulder(self, cx, cy, rx, ry, power=2.6, moss=0.0, facets=11, tone=0.0, lean=0.0):
        """A faceted stone. Each facet takes one flat shade, then an ink outline goes around it."""
        rng = self.rng
        seeds = [(rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.09, .09)) for _ in range(facets)]
        bumps = [(rng.uniform(.02, .07), k, rng.uniform(0, 6.28)) for k in (3, 5, 8)]
        inside = {}
        for y in range(int(cy - ry - 3), int(cy + ry + 4)):
            for x in range(int(cx - rx - 3 - abs(lean)), int(cx + rx + 4 + abs(lean))):
                v = (y - cy) / ry
                u = (x - cx - lean * v) / rx
                angle = math.atan2(v, u)
                edge = 1 + sum(size * math.sin(k * angle + shift) for size, k, shift in bumps)
                if abs(u) ** power + abs(v) ** power > edge:
                    continue
                a, b = sorted(((u - su) ** 2 + (v - sv) ** 2, i) for i, (su, sv, _) in enumerate(seeds))[:2]
                su, sv, bias = seeds[a[1]]
                nu, nv = .55 * su + .45 * u, .55 * sv + .45 * v
                nz = math.sqrt(max(.05, 1 - min(.95, nu * nu + nv * nv)))
                level = .33 + .66 * (nu * LIGHT[0] + nv * LIGHT[1] + nz * LIGHT[2]) + bias + tone
                level -= .16 * max(0, v)
                if b[0] - a[0] < .035:
                    level -= .13
                palette = STONE
                clump = math.sin(x // 2 * 1.9 + seeds[1][0] * 5) + math.sin(y // 2 * 2.3 + x // 2 * .7)
                if moss and v < -.52 + .25 * math.sin(3.1 * u + seeds[0][0] * 4) + .16 * clump * moss:
                    palette, level = MOSS, level - .08 + .08 * clump
                inside[x, y] = shade(level, palette)
        for (x, y) in inside:
            for dx in (-2, -1, 0, 1, 2):
                for dy in (-2, -1, 0, 1, 2):
                    if abs(dx) + abs(dy) <= 2 and (x + dx, y + dy) not in inside:
                        self.px[x + dx, y + dy] = INK
        self.px.update(inside)

    def gem(self, cx, cy, r, color, glow):
        for y in range(-r - 2, r + 3):
            for x in range(-r - 2, r + 3):
                d = abs(x) + abs(y)
                if d <= r:
                    lit = (255, 255, 240) if glow and x + y < -r // 2 else color
                    self.px[cx + x, cy + y] = lit
                elif d <= r + 1:
                    self.px[cx + x, cy + y] = INK
                elif d <= r + 2 and glow and (cx + x, cy + y) in self.px:
                    base = self.px[cx + x, cy + y]
                    self.px[cx + x, cy + y] = tuple((a + b) // 2 for a, b in zip(base, color))

    def box(self, x0, y0, x1, y1, palette, color=None):
        for y in range(y0, y1):
            for x in range(x0, x1):
                self.px[x, y] = color or shade(self.rng.random(), palette)

    def save(self, path, scale=4, fade=None):
        image = Image.new("RGBA", (self.w, self.h))
        for (x, y), color in self.px.items():
            if 0 <= x < self.w and 0 <= y < self.h:
                # He dissolves toward the ground, one checkered row at a time.
                if fade and y > fade and (y - fade) / (self.h - fade) > ((x * 7 + y * 11) % 16 + .5) / 16:
                    continue
                image.putpixel((x, y), (*color, 255))
        image.resize((self.w * scale, self.h * scale), Image.NEAREST).save(path, lossless=True, method=6)


def giant(path):
    c = Canvas(156, 168, 7)
    # Far arm, legs, then everything nearer the viewer.
    c.boulder(121, 62, 17, 15, tone=-.10)
    c.boulder(130, 86, 13, 15, tone=-.12)
    c.boulder(133, 112, 15, 16, tone=-.10)
    c.boulder(58, 146, 17, 24, 3, tone=-.05)
    c.boulder(97, 147, 18, 24, 3, tone=-.10)
    c.boulder(78, 117, 33, 17, 2.8, tone=-.03)
    c.boulder(78, 97, 37, 16, 2.8, tone=.0)
    c.boulder(78, 70, 45, 24, 2.9, moss=.35, facets=16, tone=.02)
    c.boulder(35, 59, 21, 18, moss=.55, facets=13, tone=.06)
    c.boulder(24, 87, 13, 16, tone=.02)
    c.boulder(20, 116, 17, 18, facets=13, tone=.05)
    c.boulder(74, 31, 25, 22, 3, moss=.5, facets=14, tone=.06)
    c.boulder(71, 47, 17, 8, 3, facets=8, tone=.03)
    # Brow, eyes and mouth, looking left at the traveler.
    c.box(53, 30, 88, 38, None, (26, 22, 50))
    for x in (57, 73):
        c.box(x, 31, x + 8, 36, None, (255, 180, 84))
        c.box(x + 1, 33, x + 5, 35, None, (255, 250, 214))
    for x in range(49, 92):
        # The brow slopes down to the bridge of his nose.
        y = 32 - abs(x - 69) // 5
        c.box(x, y - 4, x + 1, y - 1, None, STONE[3 if x < 69 else 2])
        c.box(x, y - 5, x + 1, y - 4, None, INK)
        c.box(x, y - 1, x + 1, y + 1, None, INK)
    c.box(58, 47, 84, 49, None, INK)
    c.box(56, 49, 59, 51, None, INK)
    c.box(83, 49, 86, 51, None, INK)
    # Eight runes, bright at the head and dead by the ground.
    for i, (y, r) in enumerate([(17, 4), (60, 5), (72, 5), (84, 5), (96, 4), (107, 4), (117, 4), (127, 3)]):
        c.gem(74, y, r, RUNE[i], i < 3)
    c.save(path, fade=128)


def stairs(path):
    c = Canvas(156, 116, 11)
    for i in range(8):
        left, top = 4 + i * 17, 100 - i * 12
        right = 153
        for y in range(top, min(116, top + 13)):
            for x in range(left, right):
                edge = x in (left, left + 1, right - 1, right - 2) or y == top or y == top + 12
                c.px[x, y] = INK if edge else STONE[5] if y < top + 3 else shade(
                    .62 - .045 * (y - top) - .10 * (((x + i * 9) // 21) % 2) + c.rng.uniform(-.05, .05), STONE)
        for x in range(left + 12 + (i * 5) % 9, right - 3, 21):
            for y in range(top + 3, min(116, top + 12)):
                c.px[x, y] = STONE[0]
        for x in range(left + 3, left + 17):
            if (x // 3 + i) % 3:
                c.px[x, top + 1] = MOSS[3]
                c.px[x, top + 2] = MOSS[2]
                if (x + i) % 5 < 2:
                    c.px[x, top + 3] = MOSS[1]
        c.gem(left + 9, top + 7, 3, RUNE[min(1, 7 - i)], True)
    c.save(path)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    giant(out / "foes" / "giant.webp")
    stairs(out / "foes" / "giant-stairs.webp")
