"""Draw the Forger of Seals, the Thousand Voices and the Knowledge Thief, and what each becomes when beaten."""

import math
import sys
from pathlib import Path

from draw_giant import INK, Canvas
from PIL import Image, ImageDraw

# Each ramp runs from deepest shadow to the lit edge.
CLOAK = [(16, 34, 50), (24, 56, 70), (36, 84, 94), (58, 122, 120), (112, 178, 160)]
CLOAK_FAR = [(13, 26, 42), (19, 42, 57), (28, 62, 76), (44, 90, 96), (76, 132, 130)]
WAX = [(82, 12, 34), (130, 22, 44), (184, 40, 48), (226, 78, 58), (255, 150, 108)]
BRASS = [(92, 56, 40), (142, 92, 44), (194, 140, 54), (236, 188, 82), (255, 234, 150)]
WOOD = [(48, 28, 34), (76, 46, 42), (110, 70, 50), (148, 100, 64), (190, 142, 92)]
SKIN = [(92, 76, 92), (132, 112, 116), (176, 156, 144), (214, 198, 172), (244, 232, 202)]
PAPER = [(132, 104, 100), (182, 152, 122), (220, 196, 150), (242, 224, 178), (255, 244, 210)]
FRESH = [(112, 150, 188), (162, 200, 222), (212, 236, 240), (240, 252, 248), (255, 255, 255)]
BONE = [(84, 70, 110), (138, 124, 154), (190, 180, 194), (228, 220, 214), (255, 250, 232)]
BONE_FAR = [(62, 52, 92), (100, 90, 130), (144, 134, 170), (184, 174, 200), (222, 214, 228)]
CORE = [(9, 4, 18), (19, 8, 34), (33, 14, 54), (58, 23, 84), (108, 44, 136)]
CORD = [(28, 14, 50), (48, 24, 80), (76, 38, 112), (116, 60, 148), (168, 102, 188)]
SHADOW = [(34, 20, 66), (52, 34, 96), (78, 54, 132), (116, 86, 178), (186, 160, 244)]
SHADOW_FAR = [(24, 15, 48), (36, 25, 70), (52, 38, 96), (78, 60, 130), (128, 104, 184)]
SACK = [(66, 40, 40), (104, 68, 48), (146, 102, 62), (184, 140, 82), (224, 188, 118)]
STONE = [(38, 38, 70), (56, 60, 98), (79, 88, 129), (109, 122, 160), (170, 182, 208)]
LEAF = [(24, 62, 58), (38, 92, 74), (72, 134, 92), (126, 178, 108), (188, 220, 132)]
TEAL = [(16, 46, 62), (22, 80, 94), (32, 122, 126), (64, 170, 154), (144, 224, 190)]
BLUE = [(24, 28, 76), (38, 48, 116), (56, 78, 160), (92, 124, 200), (160, 188, 240)]
PLUM = [(48, 18, 56), (80, 30, 80), (122, 46, 104), (168, 74, 128), (222, 128, 164)]

AMBER = (255, 184, 72)
WARM = (255, 222, 130)
WHITE = (255, 252, 226)
EERIE = (196, 255, 130)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def turned(points, cx, cy, angle=0.0, scale=1.0):
    """Place local points on the canvas, rotated by `angle` degrees."""
    cos, sin = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    return [(cx + scale * (x * cos - y * sin), cy + scale * (x * sin + y * cos)) for x, y in points]


def curve(p0, p1, p2, steps=40):
    for i in range(steps + 1):
        t = i / steps
        yield tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in zip(p0, p1, p2))


class Art(Canvas):
    def raster(self, draw):
        image = Image.new("L", (self.w, self.h))
        draw(ImageDraw.Draw(image))
        data = image.load()
        return {(x, y) for y in range(self.h) for x in range(self.w) if data[x, y]}

    def poly(self, points):
        return self.raster(lambda d: d.polygon([(round(x), round(y)) for x, y in points], fill=255))

    def oval(self, cx, cy, rx, ry):
        return {(x, y)
                for y in range(int(cy - ry - 1), int(cy + ry + 2))
                for x in range(int(cx - rx - 1), int(cx + rx + 2))
                if ((x - cx) / (rx + .35)) ** 2 + ((y - cy) / (ry + .35)) ** 2 <= 1}

    def tube(self, p0, p1, p2, r0, r1):
        """A tapering limb along a curve."""
        mask = set()
        for i, (x, y) in enumerate(curve(p0, p1, p2, 48)):
            r = r0 + (r1 - r0) * i / 48
            mask |= self.oval(x, y, r, r)
        return mask

    def ink(self, mask, width=2):
        offsets = [(dx, dy) for dx in range(-width, width + 1) for dy in range(-width, width + 1)
                   if abs(dx) + abs(dy) <= width]
        for x, y in mask:
            for dx, dy in offsets:
                if (x + dx, y + dy) not in mask:
                    self.px[x + dx, y + dy] = INK

    def solid(self, mask, ramp, line=2, light=3, shade=5):
        """A flat part with a lit upper left edge and a two step shadow along the lower right."""
        if line:
            self.ink(mask, line)

        def reach(x, y, sx, sy, limit):
            for k in range(1, limit + 1):
                if any((x + dx * k, y + dy * k) not in mask for dx, dy in ((sx, sy), (sx, 0), (0, sy))):
                    return k
            return limit + 1

        for x, y in mask:
            low = reach(x, y, 1, 1, shade)
            high = reach(x, y, -1, -1, light)
            if low <= shade // 2:
                level = 0 if shade > 3 else 1
            elif low <= shade:
                level = 1
            elif high <= 1:
                level = 4
            elif high <= light:
                level = 3
            else:
                level = 2
            self.px[x, y] = ramp[level]
        return mask

    def paint(self, mask, color, within=None):
        for p in mask if within is None else mask & within:
            self.px[p] = color

    def stroke(self, points, color, width=1):
        ends = [(round(x), round(y)) for x, y in points]
        self.paint(self.raster(lambda d: d.line(ends, fill=255, width=width)), color)

    def hem(self, mask, color, lift=3, below=0):
        """Trim that follows the lower edge of a shape."""
        for x, y in mask:
            if y >= below and (x, y + lift + 1) not in mask and (x, y + lift) in mask:
                self.paint({(x, y), (x, y - 1)}, color, within=mask)

    def glow(self, cx, cy, rx, ry, color, strength=.75):
        """Checkered light. It only fills empty pixels, so call it before the parts in front."""
        for y in range(int(cy - ry), int(cy + ry + 1)):
            for x in range(int(cx - rx), int(cx + rx + 1)):
                d = math.hypot((x - cx) / rx, (y - cy) / ry)
                if d < 1 and (x, y) not in self.px and (BAYER[y % 4][x % 4] + .5) / 16 < strength * (1 - d):
                    self.px[x, y] = color

    def spark(self, x, y, r, color=WARM):
        for k in range(-r, r + 1):
            for p in ((x + k, y), (x, y + k)):
                self.px[p] = WHITE if abs(k) <= r // 3 else color

    def seal(self, cx, cy, r, ribbons=True):
        """One wax seal. Every copy the Forger makes comes from this stamp."""
        if ribbons:
            for side, angle in ((-1, 24), (1, -24)):
                tail = [(-3, 0), (3, 0), (3, r * 1.75), (0, r * 1.45), (-3, r * 1.75)]
                self.solid(self.poly(turned(tail, cx + side * r * .25, cy + 1, angle)), PLUM, line=1, light=2, shade=2)
        blob = {(x, y)
                for y in range(cy - r - 3, cy + r + 4)
                for x in range(cx - r - 3, cx + r + 4)
                if math.hypot(x - cx, y - cy) <= r + (r * .09 + .3) * math.cos(9 * math.atan2(y - cy, x - cx)) + .35}
        self.solid(blob, WAX, light=max(2, r // 5), shade=max(2, r // 3))
        inner = r * .66
        width = 1 if r < 14 else 2
        for x, y in blob:
            d = math.hypot(x - cx, y - cy)
            lit = (x - cx) + (y - cy) < 0
            if inner - width <= d < inner:
                self.px[x, y] = WAX[0] if lit else WAX[4]
            elif d < inner - width:
                self.px[x, y] = WAX[2]
        k = max(2, round(r * .42))
        for y in range(-k, k + 1):
            for x in range(-k, k + 1):
                # A four pointed star pressed into the wax.
                if (abs(x) ** .6 + abs(y) ** .6) <= k ** .6 + .05:
                    self.px[cx + x, cy + y] = WAX[4] if x + y <= 0 else WAX[0]

    def page(self, cx, cy, w, h, angle, ramp, curl=True, lines=True):
        """A loose sheet. The writing is only ruled strokes."""
        outline = [(-w / 2, -h / 2), (w / 2 - (4 if curl else 0), -h / 2), (w / 2, -h / 2 + (4 if curl else 0)),
                   (w / 2, h / 2), (-w / 2, h / 2)]
        mask = self.solid(self.poly(turned(outline, cx, cy, angle)), ramp, line=2, light=2, shade=2)
        self.paint(mask, ramp[3])
        for x, y in mask:
            if (x + 1, y) not in mask or (x, y + 1) not in mask:
                self.px[x, y] = ramp[1]
            elif (x - 1, y) not in mask or (x, y - 1) not in mask:
                self.px[x, y] = ramp[4]
        if lines:
            for i, row in enumerate(range(int(-h / 2 + 4), int(h / 2 - 2), 4)):
                end = w / 2 - 3 - (i * 5) % 7
                self.stroke(turned([(-w / 2 + 3, row), (end, row)], cx, cy, angle), ramp[1])
        if curl:
            corner = [(w / 2 - 4, -h / 2), (w / 2, -h / 2 + 4), (w / 2 - 4, -h / 2 + 4)]
            self.paint(self.poly(turned(corner, cx, cy, angle)), ramp[1], within=mask)

# The Forger of Seals

def stamp(c, x, y, angle, scale=1.3):
    """The hand and the die it holds. The die's face is wet with wax."""
    def at(points):
        return turned(points, x, y, angle, scale)

    def local(points):
        return c.poly(at(points))

    c.solid(local([(-2, -10), (2, -10), (3, 7), (-3, 7)]), WOOD, line=2, light=2, shade=2)
    knob = at([(0, -12)])[0]
    c.solid(c.oval(knob[0], knob[1], 4.5 * scale, 4 * scale), WOOD, light=2, shade=4)
    c.solid(local([(-5, 7), (5, 7), (10, 10), (10, 13), (-10, 13), (-10, 10)]), BRASS, line=2, light=3, shade=3)
    wax = local([(-10, 14), (10, 14), (10, 16), (7, 16), (6, 20), (4, 20), (3, 16), (-2, 16), (-3, 18), (-5, 18),
                 (-5, 16), (-10, 16)])
    c.solid(wax, WAX, line=1, light=1, shade=1)
    c.paint(local([(-9, 14), (9, 14), (9, 15), (-9, 15)]), WAX[3], within=wax)
    # Three bony fingers wrapped round the handle, and a thumb behind.
    c.solid(local([(2, -6), (7, -5), (8, 1), (5, 4), (2, 3)]), SKIN, line=2, light=2, shade=3)
    for row, reach in ((-5, -6), (-1, -7), (3, -5)):
        c.solid(local([(reach, row - 1), (reach + 1, row - 2), (3, row - 2), (4, row), (3, row + 1),
                       (reach + 1, row + 1), (reach, row)]), SKIN, line=1, light=1, shade=2)


def arm(c, shoulder, elbow, hand, ramp, angle, scale=1.3):
    sx, sy = shoulder
    ex, ey = elbow
    hx, hy = hand
    upper = c.tube(shoulder, ((sx + ex) / 2, (sy + ey) / 2 - 3), elbow, 9, 7)
    fore = c.tube(elbow, ((ex + hx) / 2, (ey + hy) / 2 + 2), (hx + (ex - hx) * .22, hy + (ey - hy) * .22), 6.5, 5)
    c.solid(upper | fore, ramp, light=3, shade=5)
    # A wide cuff with a brass hem, opening toward the hand.
    dx, dy = hx - ex, hy - ey
    length = math.hypot(dx, dy) or 1
    ux, uy = dx / length, dy / length

    def at(along, across):
        return hx - ux * along - uy * across, hy - uy * along + ux * across

    cuff = c.solid(c.poly([at(16, -5), at(16, 5), at(6, 10), at(6, -10)]), ramp, light=2, shade=4)
    c.paint(c.poly([at(9, -10), at(9, 10), at(6, 10), at(6, -10)]), BRASS[3], within=cuff)
    stamp(c, hx, hy, angle, scale)


def forger(path):
    c = Art(156, 168, 3)

    # The upper pair of arms, raised high and further off.
    arm(c, (100, 74), (138, 66), (134, 25), CLOAK_FAR, 18, 1.2)
    arm(c, (58, 74), (18, 68), (23, 27), CLOAK_FAR, -18, 1.2)

    # A ragged cloak that stops short of the floor, so he hangs in the air.
    body = c.poly([(54, 68), (104, 66), (116, 86), (116, 110), (126, 134), (140, 158), (122, 151), (116, 167),
                   (102, 150), (90, 167), (80, 146), (66, 165), (60, 144), (38, 158), (48, 130), (50, 106), (44, 86)])
    c.solid(body, CLOAK, light=4, shade=8)
    for fold, level in (([(100, 96), (112, 124), (126, 148), (114, 142), (102, 122)], 1),
                        ([(92, 120), (98, 144), (94, 160), (87, 142)], 1),
                        ([(62, 112), (67, 112), (62, 138), (50, 150), (58, 130)], 3),
                        ([(72, 126), (77, 130), (74, 148), (69, 158), (68, 140)], 1)):
        c.paint(c.poly(fold), CLOAK[level], within=body)
    vest = c.poly([(66, 74), (92, 74), (86, 100), (90, 138), (84, 148), (78, 136), (70, 144), (72, 102)])
    c.paint(vest, (34, 22, 44), within=body)
    for side in ([(66, 74), (72, 102), (70, 142)], [(92, 74), (86, 100), (90, 138)]):
        c.stroke(side, INK, 4)
        c.stroke(side, BRASS[2], 2)
    c.hem(body, BRASS[1], lift=4, below=134)

    # The lower pair, fanned toward the hero and away.
    arm(c, (58, 94), (30, 112), (19, 79), CLOAK, -34)
    arm(c, (102, 94), (132, 114), (138, 80), CLOAK, 34)

    cape = c.poly([(46, 84), (56, 70), (68, 66), (98, 64), (112, 72), (120, 92), (108, 86), (101, 96), (92, 87),
                   (82, 96), (73, 87), (62, 96), (58, 85)])
    c.solid(cape, CLOAK, light=3, shade=5)
    c.hem(cape, BRASS[2], lift=3, below=80)

    # The hood leans toward the traveler and its point trails behind.
    hood = c.poly([(116, 6), (96, 5), (78, 8), (60, 16), (47, 30), (43, 47), (46, 62), (55, 74), (68, 82),
                   (88, 80), (106, 76), (116, 62), (120, 44), (114, 28), (122, 18), (134, 17)])
    c.solid(hood, CLOAK, light=5, shade=9)
    c.paint(c.poly([(102, 22), (116, 42), (114, 62), (102, 74), (108, 50)]), CLOAK[1], within=hood)
    c.stroke([(64, 17), (82, 10), (108, 9)], CLOAK[4], 2)
    face = c.poly([(50, 40), (59, 27), (75, 23), (92, 30), (99, 46), (95, 64), (82, 75), (66, 76), (54, 69), (49, 55)])
    c.ink(face, 2)
    c.paint(face, (14, 9, 28))
    c.stroke([(49, 55), (50, 40), (59, 27), (75, 23), (92, 30), (99, 46), (95, 64), (84, 73)], BRASS[2], 3)
    # A sharp pale nose and chin, with a crooked grin.
    muzzle = c.poly([(53, 57), (90, 54), (87, 66), (73, 79), (62, 74), (55, 66)])
    c.paint(muzzle, SKIN[2], within=face)
    c.paint(c.poly([(54, 58), (66, 58), (64, 73), (56, 67)]), SKIN[3], within=muzzle)
    c.paint(c.poly([(80, 56), (90, 55), (87, 66), (76, 76)]), SKIN[1], within=muzzle)
    grin = c.poly([(57, 64), (66, 67), (76, 66), (86, 59), (82, 68), (73, 73), (64, 72)])
    c.ink(grin, 1)
    c.paint(grin, (40, 10, 30))
    for x in (64, 71, 78):
        c.paint(c.poly([(x, 66), (x + 4, 66), (x + 2, 70)]), (255, 248, 225), within=grin)
    nose = c.poly([(62, 47), (68, 59), (44, 63), (54, 55)])
    c.ink(nose, 1)
    c.paint(nose, SKIN[3])
    c.paint(c.poly([(56, 61), (68, 59), (44, 63)]), SKIN[1], within=nose)
    c.paint(c.poly([(62, 49), (58, 55), (48, 61), (55, 55)]), SKIN[4], within=nose)
    # One narrow eye, and the great loupe he checks his copies with.
    c.paint(c.poly([(52, 41), (65, 47), (62, 52), (54, 48)]), AMBER)
    c.stroke([(56, 45), (61, 48)], WHITE, 2)
    c.stroke([(50, 36), (66, 44)], CLOAK[3], 3)
    lens = c.oval(81, 46, 12, 12)
    c.ink(lens, 2)
    c.solid(lens, BRASS, line=1, light=3, shade=4)
    glass = c.oval(81, 46, 8, 8)
    c.ink(glass, 1)
    c.paint(glass, (120, 62, 32))
    c.paint(c.oval(81, 46, 6, 6), AMBER)
    c.paint(c.oval(80, 45, 3, 3), WARM)
    c.paint(c.oval(77, 42, 2, 1), WHITE)
    c.stroke([(91, 54), (101, 62), (101, 76)], BRASS[2], 2)
    c.seal(80, 91, 9, ribbons=False)

    # Copy after copy, all the same.
    for x, y in ((45, 119), (80, 122), (115, 119)):
        c.seal(x, y, 11)
    for x, y, r in ((6, 60, 2), (150, 56, 2), (48, 6, 3), (140, 122, 2)):
        c.spark(x, y, r, WAX[4])
    c.save(path)


def forger_fallen(path):
    c = Art(156, 116, 5)

    # The stand: a turned post on a stone foot, and a cushion for the one true seal.
    c.solid(c.poly([(108, 105), (148, 105), (153, 113), (103, 113)]), STONE, light=3, shade=4)
    c.solid(c.poly([(119, 75), (137, 75), (134, 88), (137, 105), (119, 105), (122, 88)]), WOOD, light=3, shade=6)
    c.solid(c.poly([(112, 101), (144, 101), (144, 106), (112, 106)]), BRASS, line=1, light=2, shade=2)
    c.solid(c.poly([(105, 66), (151, 66), (151, 75), (105, 75)]), WOOD, light=2, shade=4)
    c.stroke([(107, 73), (149, 73)], BRASS[2], 2)
    c.solid(c.poly([(109, 58), (147, 58), (150, 62), (147, 66), (109, 66), (106, 62)]), PLUM, light=3, shade=4)
    for end_x, tip in ((119, 108), (137, 148)):
        tail = c.poly([(124, 52), (132, 52), (tip + 3, 78), (tip - 1, 74), (tip - 5, 80), (end_x - 4, 62)])
        c.solid(tail, PLUM, light=2, shade=3)
    c.seal(128, 37, 22, ribbons=False)
    c.spark(115, 24, 4, WAX[4])

    # A registry plinth: whoever checks the letter can stand above it.
    c.solid(c.poly([(27, 104), (97, 104), (101, 113), (23, 113)]), STONE, light=3, shade=4)
    c.solid(c.poly([(33, 68), (91, 68), (91, 105), (33, 105)]), STONE, light=3, shade=7)
    c.solid(c.poly([(26, 62), (98, 62), (98, 70), (26, 70)]), STONE, light=3, shade=3)
    c.stroke([(28, 63), (96, 63)], STONE[4], 2)

    # The original letter, pinned flat where anyone can compare against it.
    letter = c.solid(c.poly([(39, 74), (83, 73), (85, 99), (78, 101), (70, 99), (59, 102), (48, 100), (40, 101)]),
                     PAPER, light=3, shade=4)
    c.paint(letter, PAPER[3])
    for x, y in letter:
        if (x + 1, y) not in letter or (x, y + 1) not in letter:
            c.px[x, y] = PAPER[1]
    for y in range(-4, 5):
        for x in range(-4, 5):
            if abs(x) ** .6 + abs(y) ** .6 <= 4 ** .6 + .05:
                c.px[50 + x, 81 + y] = WAX[2] if x + y <= 0 else WAX[1]
    for y, left, right in ((79, 58, 78), (84, 59, 73), (90, 45, 77), (95, 45, 66)):
        x = left
        while x < right:
            step = 4 + (x * 7 + y) % 6
            c.stroke([(x, y), (min(right, x + step), y)], WOOD[2], 2)
            x += step + 3
    for x in (40, 82):
        c.solid(c.oval(x, 75, 2, 2), BRASS, line=1, light=1, shade=1)

    # An inkwell and quill, and grass coming back around them.
    c.solid(c.poly([(7, 101), (16, 101), (19, 105), (18, 113), (5, 113), (4, 105)]), BLUE, light=2, shade=4)
    c.stroke([(11, 100), (14, 79), (18, 67)], INK, 5)
    c.solid(c.poly([(12, 87), (9, 75), (14, 65), (20, 57), (19, 71), (16, 83)]), FRESH, light=2, shade=2)
    c.stroke([(12, 97), (18, 63)], FRESH[1], 1)
    for x, h in ((3, 7), (22, 9), (102, 8), (99, 5), (151, 6)):
        for dx, lean, level in ((-2, -3, 2), (0, 0, 3), (2, 3, 2)):
            c.stroke([(x + dx, 113), (x + dx + lean, 113 - h + abs(lean))], LEAF[level], 1)
    for x, y, r in ((102, 22, 3), (152, 16, 2), (150, 52, 2), (31, 44, 2), (100, 48, 2)):
        c.spark(x, y, r)
    c.save(path)


# The Thousand Voices

def face(c, cx, cy, scale=1.0, angle=0.0, ramp=BONE, mood="shout"):
    """One mask of the choir. Every copy is cut from this pattern and looks to the left."""
    def local(points):
        return turned(points, cx, cy, angle, scale)

    def part(points):
        return c.poly(local([(x - 1.2, y) for x, y in points]))

    def line(points, color, width=1):
        c.stroke(local([(x - 1.2, y) for x, y in points]), color, width)

    outline = [(-11, -11), (-7, -16), (0, -18), (7, -16), (11, -11), (13, -2), (11, 8), (6, 16), (0, 19),
               (-6, 16), (-11, 8), (-13, -2)]
    shell = c.solid(c.poly(local(outline)), ramp, line=2, light=max(2, round(2.4 * scale)),
                    shade=max(3, round(4 * scale)))
    dark = (30, 12, 44)
    thick = 2 if scale > 1.4 else 1
    eye, mouth = (255, 112, 196), (156, 40, 112)
    if mood == "shout":
        # Slanted hollow eyes under a hard brow, and a mouth that never closes.
        c.paint(part([(-11, -7), (-2, -3), (-2, 1), (-5, 2), (-9, 0)]), dark, within=shell)
        c.paint(part([(11, -7), (2, -3), (2, 1), (5, 2), (9, 0)]), dark, within=shell)
        c.paint(part([(-7, -2), (-4, -1), (-4, 0), (-7, -1)]), eye, within=shell)
        c.paint(part([(7, -2), (4, -1), (4, 0), (7, -1)]), eye, within=shell)
        line([(-11, -9), (-2, -5)], ramp[1], thick + 1)
        line([(11, -9), (2, -5)], ramp[1], thick + 1)
        line([(0, -4), (-1, 3), (-3, 4)], ramp[1], thick)
        lips = part([(-7, 8), (-4, 6), (0, 7), (4, 6), (7, 8), (5, 13), (2, 16), (-2, 16), (-5, 13)])
        c.ink(lips, 1)
        c.paint(lips, dark)
        c.paint(part([(-3, 13), (0, 11), (3, 13), (1, 15), (-1, 15)]), mouth, within=lips)
        c.paint(part([(-5, 7), (-3, 7), (-4, 9)]) | part([(3, 7), (5, 7), (4, 9)]), ramp[4])
        c.paint(part([(0, -16), (2, -12), (0, -9), (-2, -12)]), (190, 56, 150), within=shell)
    else:
        if mood == "smile":
            line([(-9, -2), (-6, -5), (-3, -2)], dark, 2)
            line([(3, -2), (6, -5), (9, -2)], dark, 2)
            line([(-6, 8), (-2, 11), (2, 11), (6, 8)], dark, 2)
        elif mood == "calm":
            line([(-9, -3), (-6, -1), (-3, -3)], dark, 2)
            line([(3, -3), (6, -1), (9, -3)], dark, 2)
            line([(-3, 10), (3, 10)], dark, 2)
        elif mood == "wonder":
            c.paint(part([(-8, -5), (-5, -5), (-4, -1), (-7, 0), (-9, -2)]), dark, within=shell)
            c.paint(part([(5, -5), (8, -5), (9, -2), (7, 0), (4, -1)]), dark, within=shell)
            c.paint(part([(-2, 8), (2, 8), (3, 11), (2, 13), (-2, 13), (-3, 11)]), dark, within=shell)
        else:  # wink
            line([(-9, -3), (-3, -3)], dark, 2)
            c.paint(part([(4, -5), (8, -5), (9, -1), (6, 0), (4, -1)]), dark, within=shell)
            line([(-5, 9), (-1, 11), (5, 7)], dark, 2)
        line([(0, -4), (-1, 3), (-3, 4)], ramp[1])


def voices(path):
    c = Art(156, 168, 13)

    # One robe for the whole choir, rising like a hill and coming apart at the hem.
    robe = c.poly([(56, 60), (98, 60), (108, 86), (112, 116), (122, 138), (140, 164), (121, 158), (110, 167),
                   (97, 154), (85, 167), (73, 153), (60, 167), (49, 155), (32, 165), (38, 146), (18, 158),
                   (36, 130), (44, 104), (46, 84)])

    c.solid(robe, CORD, light=5, shade=11)
    for fold, level in (([(52, 92), (60, 98), (56, 134), (44, 152), (52, 122)], 1),
                        ([(96, 96), (106, 90), (110, 128), (120, 150), (100, 128)], 1),
                        ([(66, 122), (72, 126), (70, 148), (62, 162), (64, 142)], 1),
                        ([(88, 124), (94, 122), (100, 148), (96, 158), (90, 142)], 0),
                        ([(48, 90), (52, 88), (47, 116), (40, 132), (44, 108)], 3)):
        c.paint(c.poly(fold), CORD[level], within=robe)
    # Long necks fan out from the shoulders, and every one ends in the same face.
    for start, bend, end in (((62, 76), (48, 40), (34, 34)), ((94, 74), (108, 38), (122, 32)),
                             ((60, 100), (22, 108), (21, 80)), ((98, 98), (136, 106), (136, 76)),
                             ((56, 122), (32, 140), (28, 122)), ((102, 120), (128, 142), (130, 118))):
        neck = c.solid(c.tube(start, bend, end, 7.5, 5.5), SHADOW, light=3, shade=4)
        for i, (x, y) in enumerate(curve(start, bend, end, 14)):
            if 3 < i < 13 and i % 2 == 0:
                c.paint(c.oval(x, y, 1.8, 1.8), SHADOW[4], within=neck)

    # More of them pushing out of the cloth, too many to count.
    for x, y, s, a in ((52, 141, .46, -16), (103, 143, .5, 14), (80, 150, .42, 4)):
        face(c, x, y, s, a, ramp=BONE_FAR)

    face(c, 34, 30, 1.02, -15)
    face(c, 122, 28, 1.02, 15)
    face(c, 21, 80, 1.02, -7)
    face(c, 135, 76, 1.02, 9)
    face(c, 28, 121, .9, -20)
    face(c, 130, 117, .9, 18)
    face(c, 79, 13, .62, 2)

    # The loudest mask, the one the others copy.
    face(c, 77, 58, 2.05, -3)

    # What they are all repeating: one old report, torn and yellowed.
    note = c.solid(c.poly([(61, 101), (70, 103), (75, 99), (93, 101), (90, 110), (95, 118), (89, 128), (82, 122),
                           (76, 130), (62, 125), (65, 115), (59, 108)]), PAPER, light=2, shade=4)
    c.paint(note, PAPER[3])
    for x, y in note:
        if (x + 1, y) not in note or (x, y + 1) not in note:
            c.px[x, y] = PAPER[1]
    for y, left, right in ((107, 66, 86), (112, 68, 89), (117, 66, 80), (122, 68, 74)):
        c.stroke([(left, y), (right, y + 1)], WOOD[3], 2)
    c.solid(c.oval(85, 121, 4, 4), WAX, line=1, light=2, shade=2)
    for side, x in ((-1, 60), (1, 93)):
        hand = c.tube((x + side * 14, 96), (x + side * 12, 118), (x + side * 1, 113), 5, 3.5)
        for k, dy in enumerate((-6, 0, 6)):
            hand |= c.tube((x + side * 3, 112), (x - side * 4, 108 + dy), (x - side * 7, 112 + dy), 2.2, 1.1)
        c.solid(hand, SHADOW, light=2, shade=3)

    # The sound goes out toward the hero.
    for cx, cy in ((19, 89), (31, 38)):
        for r in (17, 22):
            for i in range(146, 205, 2):
                a = math.radians(i)
                x, y = round(cx + r * math.cos(a)), round(cy + r * math.sin(a))
                c.paint({(x, y), (x - 1, y)}, CORD[4])
    for x, y, r in ((55, 12, 3), (103, 8, 2), (150, 48, 2), (6, 46, 2), (148, 108, 3)):
        c.spark(x, y, r, CORD[4])
    c.save(path, fade=138)


def voices_fallen(path):
    c = Art(156, 116, 17)

    # The bell post: one clear call, rung once.
    c.solid(c.poly([(131, 12), (139, 12), (139, 106), (131, 106)]), WOOD, light=2, shade=4)
    c.solid(c.poly([(103, 9), (146, 9), (150, 13), (146, 18), (103, 18)]), WOOD, light=3, shade=4)
    c.solid(c.poly([(131, 34), (115, 18), (122, 18), (133, 29)]), WOOD, light=2, shade=3)
    c.solid(c.poly([(125, 104), (145, 104), (149, 113), (121, 113)]), STONE, light=3, shade=4)
    c.solid(c.poly([(112, 17), (120, 17), (119, 25), (113, 25)]), BRASS, line=1, light=1, shade=2)
    c.solid(c.oval(116, 57, 5, 5), BRASS, light=2, shade=3)
    bell = c.poly([(111, 24), (121, 24), (126, 29), (127, 41), (130, 48), (133, 51), (131, 54), (101, 54),
                   (99, 51), (102, 48), (105, 41), (106, 29)])
    c.solid(bell, BRASS, light=4, shade=7)
    c.paint(c.poly([(108, 31), (110, 29), (110, 41), (107, 47), (104, 49), (108, 41)]), BRASS[4], within=bell)
    c.paint(c.poly([(99, 46), (135, 46), (135, 48), (99, 48)]), BRASS[1], within=bell)
    for x in (109, 116, 123):
        c.paint(c.poly([(x - 2, 37), (x, 35), (x + 2, 37), (x, 39)]), WARM, within=bell)

    # A speaking platform, with room on top for whoever checks the evidence.
    for x in (13, 101):
        c.solid(c.poly([(x, 68), (x + 8, 68), (x + 8, 107), (x, 107)]), WOOD, light=2, shade=4)
        c.solid(c.poly([(x - 3, 104), (x + 11, 104), (x + 13, 113), (x - 5, 113)]), STONE, light=3, shade=4)
    c.solid(c.poly([(8, 62), (114, 62), (114, 71), (8, 71)]), WOOD, light=3, shade=4)
    c.stroke([(9, 63), (113, 63)], WOOD[4], 2)
    for x in (30, 52, 74, 96):
        c.stroke([(x, 64), (x, 69)], WOOD[0], 1)
    c.stroke([(21, 72), (101, 72)], INK, 4)
    c.stroke([(21, 72), (101, 72)], WOOD[1], 2)

    # Four voices, each with its own face, hung where anyone can tell them apart.
    for x, y, ramp, mood, tilt in ((33, 90, TEAL, "smile", -7), (51, 94, BRASS, "calm", 4),
                                   (70, 89, PLUM, "wonder", -4), (89, 93, BLUE, "wink", 7)):
        c.stroke([(x, 72), (x, y - 12)], INK, 3)
        c.stroke([(x, 72), (x, y - 12)], PAPER[2], 1)
        warm = [ramp[1], ramp[2], ramp[3], ramp[4], (255, 250, 235)]
        face(c, x, y, .72, tilt, ramp=warm, mood=mood)
        c.solid(c.oval(x, 72, 2, 2), BRASS, line=1, light=1, shade=1)

    for x, h in ((5, 9), (26, 6), (62, 5), (96, 6), (117, 8), (152, 7)):
        for dx, lean, level in ((-2, -3, 2), (0, 0, 3), (2, 3, 2)):
            c.stroke([(x + dx, 113), (x + dx + lean, 113 - h + abs(lean))], LEAF[level], 1)
    for x, y, r in ((95, 32, 3), (100, 64, 2), (146, 44, 3), (125, 68, 2), (8, 48, 2)):
        c.spark(x, y, r)
    c.save(path)


# The Knowledge Thief

def claw(c, x, y, angle, ramp):
    """A hand of long hooked fingers."""
    palm = c.oval(x, y, 6, 5)
    fingers = set()
    for spread, length in ((-52, 15), (-16, 18), (20, 17), (58, 13)):
        a = angle + spread
        knuckle = turned([(length * .62, 0)], x, y, a)[0]
        tip = turned([(length, 0)], x, y, a + 26)[0]
        fingers |= c.tube((x, y), knuckle, tip, 2.4, .6)
    c.solid(palm | fingers, ramp, line=2, light=2, shade=2)


def thief(path):
    c = Art(156, 168, 19)
    # Old pages, forced out of the bottom of the sack.
    c.page(139, 131, 17, 21, 28, PAPER)
    c.page(123, 150, 16, 19, -22, PAPER)
    c.page(142, 155, 11, 13, 52, PAPER, curl=False)
    c.page(144, 108, 10, 13, -36, PAPER, curl=False)

    # Far leg and far arm.
    leg = c.tube((88, 112), (116, 122), (104, 142), 9, 5.5) | c.tube((104, 142), (100, 150), (91, 160), 5.5, 4)
    c.solid(leg | c.poly([(92, 156), (94, 163), (76, 165), (84, 160)]), SHADOW_FAR, light=2, shade=4)

    # The long body, bent under its load.
    spine = c.tube((60, 60), (88, 72), (84, 112), 12, 9)
    tail = c.poly([(78, 100), (96, 104), (104, 124), (96, 120), (94, 136), (86, 122), (78, 134), (78, 116)])
    c.solid(spine | tail, SHADOW, light=3, shade=7)
    leg = c.tube((80, 110), (46, 116), (50, 136), 10, 6) | c.tube((50, 136), (56, 144), (48, 158), 6, 4)
    c.solid(leg | c.poly([(50, 154), (50, 162), (26, 164), (38, 158)]), SHADOW, light=2, shade=4)

    # The sack, far too full.
    sack = c.poly([(79, 33), (92, 31), (104, 37), (124, 40), (139, 52), (148, 70), (147, 90), (139, 106),
                   (124, 115), (106, 116), (90, 107), (81, 92), (80, 72), (86, 56), (79, 43)])
    c.solid(sack, SACK, light=6, shade=11)
    for crease, level in (([(92, 44), (108, 56), (118, 74), (104, 62)], 1),
                          ([(86, 62), (96, 76), (96, 92), (88, 82)], 3),
                          ([(130, 62), (138, 78), (134, 96), (131, 80)], 1),
                          ([(100, 100), (116, 106), (130, 102), (114, 112)], 1)):
        c.paint(c.poly(crease), SACK[level], within=sack)
    seam = [(93, 46), (87, 64), (87, 84), (95, 101), (108, 110)]
    c.stroke(seam, SACK[0], 1)
    for (x0, y0), (x1, y1) in zip(seam, seam[1:]):
        for t in (.25, .75):
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            along = math.hypot(x1 - x0, y1 - y0)
            nx, ny = -(y1 - y0) / along * 3, (x1 - x0) / along * 3
            c.stroke([(x - nx, y - ny), (x + nx, y + ny)], SACK[0], 1)
    c.solid(c.poly([(112, 52), (131, 57), (127, 75), (108, 69)]), PLUM, line=1, light=2, shade=3)
    for x, y in ((115, 52), (123, 54), (130, 61), (128, 69), (122, 74), (113, 71), (109, 63), (110, 56)):
        c.stroke([(x - 2, y - 1), (x + 2, y + 1)], PAPER[3], 1)
    # The split seam at the bottom, with one more old page halfway out.
    hole = c.poly([(116, 101), (124, 96), (127, 101), (138, 93), (136, 104), (142, 106), (128, 113), (126, 108),
                   (118, 111)])
    c.ink(hole, 1)
    c.paint(hole, (30, 16, 30))
    c.page(130, 114, 15, 18, -34, PAPER)
    c.stroke([(117, 101), (124, 96), (127, 101), (137, 94)], SACK[4], 1)

    # New pages crammed in at the top, pushing the rest down.
    c.page(86, 17, 17, 22, -20, FRESH)
    c.page(107, 20, 16, 22, 24, FRESH)
    c.page(97, 24, 17, 24, 4, FRESH)
    neck = c.poly([(78, 33), (87, 29), (96, 34), (106, 32), (112, 39), (102, 46), (88, 44), (80, 42)])
    c.solid(neck, SACK, light=3, shade=4)
    c.stroke([(82, 40), (94, 43), (108, 39)], INK, 5)
    c.stroke([(82, 40), (94, 43), (108, 39)], BRASS[2], 3)
    for x, y, h in ((80, 1, 4), (95, 2, 7), (112, 3, 6), (100, 1, 3)):
        c.stroke([(x, y), (x, y + h - 2)], FRESH[1], 1)
    for x, y, r in ((117, 9, 3), (74, 9, 2), (123, 27, 2)):
        c.spark(x, y, r, FRESH[2])

    # One arm hauls the neck of the sack over his shoulder.
    hauling = c.tube((68, 66), (58, 42), (63, 30), 8.5, 6) | c.tube((63, 30), (71, 24), (84, 36), 6, 4.5)
    c.solid(hauling, SHADOW, light=2, shade=4)
    claw(c, 84, 38, 38, SHADOW)

    # The head: a low hood and a long nose.
    hood = c.poly([(68, 37), (58, 33), (46, 32), (36, 37), (29, 45), (26, 54), (31, 57), (33, 67), (41, 72),
                   (55, 72), (66, 66), (70, 54), (78, 52), (88, 56), (80, 44)])
    c.solid(hood, SHADOW, light=3, shade=6)
    visage = c.poly([(31, 49), (38, 43), (50, 42), (60, 48), (61, 59), (54, 67), (42, 68), (35, 63), (33, 56),
                     (19, 61), (30, 52)])
    c.ink(visage, 1)
    c.paint(visage, (16, 9, 30))
    c.stroke([(26, 54), (30, 47), (38, 41), (50, 40), (60, 45), (64, 52)], SHADOW[4], 1)
    c.paint(c.poly([(33, 48), (42, 51), (45, 55), (37, 55)]), EERIE)
    c.paint(c.poly([(50, 54), (53, 50), (60, 49), (57, 55)]), EERIE)
    c.paint(c.poly([(39, 52), (41, 52), (41, 54), (39, 54)]), INK)
    c.paint(c.poly([(52, 52), (54, 52), (54, 54), (52, 54)]), INK)
    grin = [(36, 61), (41, 64), (48, 64), (55, 60), (50, 67), (42, 67)]
    c.paint(c.poly(grin), BONE[3])
    for x in (41, 45, 49):
        c.stroke([(x, 63), (x, 67)], (16, 9, 30), 1)

    # The near arm reaches out for something new to take.
    reach = c.tube((67, 74), (60, 112), (41, 108), 9, 6.5) | c.tube((41, 108), (30, 107), (22, 102), 6.5, 4.5)
    c.page(15, 85, 18, 23, -16, FRESH)
    c.solid(reach, SHADOW, light=2, shade=4)
    claw(c, 20, 99, -96, SHADOW)
    for x, y, r in ((8, 66, 3), (29, 81, 2), (6, 108, 2)):
        c.spark(x, y, r, FRESH[2])
    c.save(path)


def book(c, left, top, width, height, ramp, worn):
    """A closed book lying flat: rounded spine on the left, page edges on the right."""
    right = left + width
    cover = c.poly([(left + 3, top), (right, top), (right, top + height), (left + 3, top + height),
                    (left, top + height - 3), (left, top + 3)])
    c.solid(cover, ramp, light=2, shade=3)
    leaves = c.poly([(left + 15, top + 3), (right - 1, top + 3), (right - 1, top + height - 3),
                     (left + 15, top + height - 3)])
    edge = PAPER if worn else FRESH
    c.paint(leaves, edge[3] if worn else edge[2], within=cover)
    for y in range(top + 5, top + height - 2, 3):
        c.stroke([(left + 18 + (y * 5) % 9, y), (right - 2, y)], edge[1], 1)
    c.stroke([(left + 15, top + 3), (right - 1, top + 3)], edge[1], 1)
    c.stroke([(left + 14, top + 2), (left + 14, top + height - 2)], INK, 1)
    for x in (left + 5, left + 10):
        c.stroke([(x, top + 1), (x, top + height - 1)], BRASS[2] if worn else BRASS[3], 2)
    if worn:
        # Frayed corners and a split in the old leather.
        c.stroke([(left + 2, top + 4), (left + 4, top + 7), (left + 3, top + 9)], ramp[0], 1)
        c.paint({(left + 13, top + 1), (left + 14, top + 1), (left + 12, top + height - 1), (right - 8, top + 1),
                 (right - 7, top + 1)}, PAPER[1])


def thief_fallen(path):
    c = Art(156, 116, 23)
    brown = [(56, 32, 34), (88, 52, 40), (122, 78, 48), (158, 108, 62), (198, 152, 90)]
    olive = [(38, 44, 38), (62, 70, 46), (94, 100, 56), (130, 134, 72), (178, 178, 104)]

    # Old and new, turn and turn about, stacked high enough to stand on.
    book(c, 30, 100, 80, 13, brown, True)
    book(c, 36, 87, 70, 11, TEAL, False)
    book(c, 29, 75, 74, 10, olive, True)
    book(c, 38, 62, 66, 11, BLUE, False)

    # A lectern beside them, and one book open: an old leaf on one side and a new one on the other.
    c.solid(c.poly([(127, 60), (134, 60), (134, 106), (127, 106)]), WOOD, light=2, shade=4)
    c.solid(c.poly([(116, 105), (145, 105), (149, 113), (112, 113)]), WOOD, light=3, shade=4)
    c.solid(c.poly([(111, 56), (150, 56), (147, 62), (114, 62)]), WOOD, light=2, shade=3)
    c.solid(c.poly([(106, 52), (130, 58), (154, 49), (152, 57), (131, 63), (109, 59)]), PLUM, light=2, shade=3)
    old_leaf = c.solid(c.poly([(130, 56), (125, 43), (117, 38), (108, 41), (106, 52), (108, 53), (116, 49),
                               (123, 51)]), PAPER, light=2, shade=3)
    new_leaf = c.solid(c.poly([(131, 56), (135, 42), (144, 36), (153, 38), (154, 50), (152, 51), (144, 47),
                               (137, 50)]), FRESH, light=2, shade=3)
    for leaf, ink_color, rows in (
            (old_leaf, WOOD[3], (((110, 45), (117, 43), (124, 49)), ((110, 50), (117, 47), (125, 53)))),
            (new_leaf, FRESH[0], (((137, 46), (143, 41), (151, 42)), ((137, 51), (144, 46), (151, 47))))):
        for row in rows:
            c.paint(c.raster(lambda d: d.line(row, fill=255)), ink_color, within=leaf)
    c.stroke([(130, 46), (130, 60)], INK, 1)
    # One ribbon marks the page where both are read.
    c.solid(c.poly([(131, 58), (137, 58), (139, 72), (137, 82), (134, 77), (131, 83), (133, 71)]), BRASS, line=2,
            light=2, shade=2)

    # A lamp to read them by.
    c.solid(c.poly([(7, 108), (27, 108), (30, 113), (4, 113)]), BRASS, light=2, shade=3)
    glass = c.solid(c.poly([(9, 85), (25, 85), (27, 108), (7, 108)]), BRASS, light=2, shade=2)
    c.paint(c.poly([(11, 88), (23, 88), (24, 105), (10, 105)]), AMBER, within=glass)
    c.paint(c.poly([(17, 90), (21, 98), (20, 103), (14, 103), (13, 98)]), WARM)
    c.paint(c.oval(17, 100, 2, 3), WHITE)
    c.stroke([(17, 87), (17, 90)], BRASS[1], 1)
    c.solid(c.poly([(6, 81), (28, 81), (25, 86), (9, 86)]), BRASS, light=2, shade=3)
    c.solid(c.poly([(12, 74), (22, 74), (26, 81), (8, 81)]), BRASS, light=2, shade=3)
    c.solid(c.oval(17, 69, 5, 5) - c.oval(17, 69, 2, 2), BRASS, line=1, light=1, shade=1)

    for x, h in ((35, 7), (108, 8), (150, 9), (2, 6)):
        for dx, lean, level in ((-2, -3, 2), (0, 0, 3), (2, 3, 2)):
            c.stroke([(x + dx, 113), (x + dx + lean, 113 - h + abs(lean))], LEAF[level], 1)
    for x, y, r in ((106, 28, 3), (148, 24, 3), (130, 20, 2), (148, 78, 2), (28, 56, 2), (8, 40, 2)):
        c.spark(x, y, r)
    c.save(path)


if __name__ == "__main__":
    out = Path(sys.argv[1]) / "foes"
    forger(out / "forger.webp")
    forger_fallen(out / "forger-fallen.webp")
    voices(out / "thousand-voices.webp")
    voices_fallen(out / "thousand-voices-fallen.webp")
    thief(out / "knowledge-thief.webp")
    thief_fallen(out / "knowledge-thief-fallen.webp")
