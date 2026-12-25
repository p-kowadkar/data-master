"""Draw the finale's lesser demon, The Corrector, and what is left once its spell is repaired.

It knocks with a correction, checks that correction with its own two sock puppets and rubs out
the page it replaces. Beaten, it waits its turn for someone else's proof beside a shelf that
keeps every version. Run from web/: python tools/draw_foes_e.py src/art
"""

import sys
from pathlib import Path

from draw_foes_c import BRASS, IVORY, PAGE, Art, curve, grow, oval, poly, rect, tube, turned
from draw_giant import INK

# Ramps run from shadow to highlight.
HIDE = [(48, 10, 38), (84, 16, 48), (126, 24, 52), (174, 40, 54), (212, 62, 60), (242, 104, 80), (255, 164, 120)]
FELT = [(66, 14, 46), (104, 22, 52), (150, 34, 56), (192, 52, 58), (228, 82, 68), (250, 134, 98)]
WING = [(34, 12, 48), (58, 20, 66), (88, 30, 82), (122, 42, 96), (160, 60, 108)]
VISOR = [(10, 40, 46), (16, 70, 62), (28, 108, 74), (54, 154, 86), (112, 204, 108), (196, 244, 156)]
VEST = [(18, 18, 46), (28, 30, 70), (40, 48, 102), (58, 72, 134), (86, 106, 170), (130, 156, 208)]
CLOTH = [(128, 130, 168), (176, 180, 208), (218, 222, 236), (246, 246, 250), (255, 255, 255)]
STRIPE = [(20, 60, 86), (30, 96, 116), (48, 138, 144), (86, 182, 170), (146, 220, 196)]
RUBBER = [(108, 36, 72), (158, 58, 92), (210, 92, 112), (244, 134, 136), (255, 182, 170)]
SLEEVE = [(40, 46, 90), (62, 74, 126), (92, 108, 162), (132, 150, 198), (180, 196, 228)]
BOARD = [(40, 22, 36), (68, 38, 44), (102, 58, 48), (142, 86, 56), (184, 122, 72), (216, 164, 100)]
FADED = [(58, 48, 66), (90, 72, 82), (124, 100, 96), (162, 134, 112), (196, 170, 134)]
OXBLOOD = [(50, 14, 32), (86, 22, 40), (126, 36, 46), (168, 56, 52), (202, 88, 66)]
NAVY = [(20, 24, 62), (30, 44, 98), (44, 74, 138), (66, 112, 176), (110, 160, 214)]
MOSSY = [(20, 46, 42), (32, 76, 56), (52, 112, 72), (86, 148, 82), (140, 188, 100)]
PLUMB = [(44, 18, 62), (72, 32, 96), (108, 52, 132), (150, 80, 166), (196, 126, 200)]
LAMP = [(228, 138, 58), (255, 190, 80), (255, 225, 132), (255, 250, 216)]

EYE = (255, 206, 62)
EYE_LIT = (255, 240, 150)
REDINK = (206, 40, 56)
CHECK = (255, 255, 244)


def outline_only(a, pixels, width=1, color=INK):
    a.paint(grow(pixels, width) - pixels, color)


def seam(a, points, color, within, dash=2, gap=2):
    """A row of stitches along a path."""
    path = curve(points, 120)
    run = 0.0
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        run += ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5
        p = (round(x1), round(y1))
        if run % (dash + gap) < dash and p in within:
            a.px[p] = color


def star(a, x, y, color, size=2):
    """A small four point glint with a hot middle."""
    for i in range(-size, size + 1):
        a.px[x + i, y] = color
        a.px[x, y + i] = color
    a.px[x, y] = CHECK


# ---------------------------------------------------------------- the demon's parts


def horn(a, points, tone=0.0):
    shape = tube(points, 7.5, .8, 140)
    a.part(shape, IVORY, bevel=6, tone=tone, cast=False)
    path = curve(points, 100)
    for i in (20, 36, 52, 67):
        x, y = path[i]
        px, py = path[i - 6]
        dx, dy = x - px, y - py
        size = (dx * dx + dy * dy) ** .5 or 1
        nx, ny = -dy / size * 9, dx / size * 9
        a.line([(x - nx, y - ny), (x + dx * .35, y + dy * .35), (x + nx, y + ny)], IVORY[1], 0, within=shape)
    return shape


def ear(a, points, inner, tone=0.0):
    a.part(poly(*points), HIDE, bevel=6, tone=tone, cast=False)
    a.part(poly(*inner), RUBBER, bevel=3, tone=-.14, outline=1, cast=False)


def wing(a):
    membrane = poly((62, 72), (46, 40), (30, 22), (3, 14), (10, 30), (3, 45), (16, 46), (13, 63), (28, 61),
                    (29, 78), (43, 74), (52, 90), (66, 88))
    a.part(membrane, WING, bevel=5, tone=.08, fall=.16)
    for end in ((3, 14), (3, 45), (13, 63), (29, 78)):
        a.line([(60, 72), (36, 38), end], WING[4], 0, within=membrane)
    arm = tube([(62, 76), (44, 36), (20, 18), (4, 13)], 3.6, 1.4)
    a.part(arm, HIDE, bevel=3, tone=-.02, outline=1, cast=False)
    a.part(tube([(22, 22), (18, 16), (20, 9)], 3, .5), IVORY, bevel=2, tone=.08, outline=1, cast=False)


def old_page(a):
    """The version it wants gone, half rubbed away."""
    page = poly(*turned([(127, 2), (150, 2), (154, 6), (154, 39), (149, 36), (144, 40), (139, 37), (133, 40),
                         (127, 37)], 140, 21, 8))
    a.part(page, PAGE, bevel=4, tone=.02, cast=False)
    for y, right in ((8, 148), (13, 144), (18, 150), (23, 146), (28, 149), (33, 143)):
        a.line(turned([(131, y), (right, y)], 140, 21, 8), PAGE[1], 0, within=page)
    # Where the rubber has passed there is nothing left to read.
    smear = tube([(155, 14), (145, 18), (136, 25)], 5.5) & page
    a.paint(smear, PAGE[4])
    a.paint(tube([(152, 15), (144, 19), (137, 26)], 2) & page, PAGE[5])


def eraser_tail(a):
    tail = tube([(106, 142), (156, 160), (160, 94), (156, 46), (144, 27)], 6, 2.8, 220)
    a.part(tail, HIDE, bevel=6, tone=-.03)

    def shape(*points):
        return poly(*turned(points, 134, 33, -36))

    rubber = shape((120, 27), (141, 27), (143, 30), (143, 38), (140, 41), (120, 41), (117, 38), (117, 30))
    a.part(rubber, RUBBER, bevel=5, tone=.12)
    sleeve = shape((137, 26), (147, 26), (147, 42), (137, 42))
    a.part(sleeve, SLEEVE, bevel=4, tone=.04, outline=2, cast=False)
    a.line(turned([(141, 28), (141, 40)], 134, 33, -36), SLEEVE[4], 0, within=sleeve)
    a.line(turned([(144, 28), (144, 40)], 134, 33, -36), SLEEVE[1], 0, within=sleeve)
    a.line(turned([(121, 30), (133, 30)], 134, 33, -36), RUBBER[4], 0, within=rubber)
    # Crumbs of the old line.
    for x, y, w in ((116, 34, 2), (118, 45, 1), (124, 48, 2), (131, 47, 1)):
        crumb = rect(x, y, x + w + 1, y + 2)
        a.ink(crumb, 1)
        a.paint(crumb, RUBBER[3])


def torso(a):
    body = oval(86, 112, 32, 34, 2.2) | oval(87, 140, 37, 27, 2.3)
    a.part(body, HIDE, bevel=20, tone=.02, fall=.2)
    belly = oval(84, 138, 20, 26) & body
    a.part(belly, HIDE, bevel=14, tone=.14, outline=1, cast=False)
    for y in (132, 141, 150):
        a.line([(70, y), (84, y + 4), (98, y)], HIDE[2], 0, within=belly)

    # A clerk's waistcoat, buttoned to look official.
    left = poly((57, 86), (74, 82), (81, 112), (83, 140), (76, 156), (68, 146), (56, 152), (51, 120))
    right = poly((98, 82), (115, 87), (122, 122), (120, 152), (108, 146), (98, 158), (90, 140), (91, 112))
    for side, tone in ((left, .06), (right, -.04)):
        a.part(side & grow(body, 2), VEST, bevel=7, tone=tone, fall=.14)
    for points in ([(73, 84), (80, 112), (81, 138)], [(99, 84), (93, 112), (92, 138)]):
        a.line(points, BRASS[3], 0)
    for x, y in ((74, 130), (75, 141)):
        button = oval(x, y, 1.8, 1.8)
        outline_only(a, button)
        a.paint(button, BRASS[4])


def correction(a):
    """The new page it wants filed: one line struck out, its own words written over, its own seal."""

    def shape(*points):
        return poly(*turned(points, 87, 113, -5))

    page = shape((70, 94), (99, 94), (105, 100), (105, 134), (70, 134))
    a.part(page, PAGE, bevel=4, tone=.2)
    a.paint(page, PAGE[4])
    for x, y in page:
        if (x + 1, y) not in page or (x, y + 1) not in page or (x + 2, y) not in page:
            a.px[x, y] = PAGE[2]
        elif (x - 1, y) not in page or (x, y - 1) not in page:
            a.px[x, y] = PAGE[5]
    fold = shape((99, 94), (105, 100), (99, 100))
    a.part(fold, PAGE, bevel=2, tone=-.08, outline=1, cast=False)

    def rule(x0, y, x1, color, width=0):
        a.line(turned([(x0, y), (x1, y)], 87, 113, -5), color, width, within=page)

    # Everything that matters sits high on the page: the dialogue box covers the rest.
    # One line is struck out and new words are squeezed in over it.
    for x0, x1 in ((77, 82), (84, 92), (94, 99)):
        rule(x0, 99, x1, REDINK)
        rule(x0, 100, x1, REDINK)
    rule(74, 104, 99, PAGE[0])
    for drop in (0, 1):
        a.line(turned([(72, 106 + drop), (101, 102 + drop)], 87, 113, -5), REDINK, 0)
    a.line(turned([(72, 112), (75, 108), (78, 112)], 87, 113, -5), REDINK, 0)
    rule(82, 110, 90, PAGE[1])
    rule(74, 116, 86, PAGE[1])
    rule(74, 122, 87, PAGE[1])
    rule(74, 128, 98, PAGE[1])

    # The seal carries its own likeness: it certified this one itself.
    x, y = (round(v) for v in turned([(96, 113)], 87, 113, -5)[0])
    seal = oval(x, y, 7, 7)
    outline_only(a, seal, 1, HIDE[0])
    a.paint(seal, HIDE[3])
    a.paint({(px, py) for px, py in seal if (px - 1, py - 1) not in seal}, HIDE[5])
    a.paint(oval(x, y + 1, 3.4, 2.8), EYE_LIT)
    for dx, dy in ((-4, -4), (-4, -3), (-3, -2), (-2, -2), (4, -4), (4, -3), (3, -2), (2, -2)):
        a.px[x + dx, y + dy] = EYE_LIT
    a.dots(HIDE[1], (x - 2, y), (x - 1, y + 1), (x + 2, y), (x + 1, y + 1), (x - 1, y + 2), (x, y + 3), (x + 1, y + 2))


def collar(a):
    for points, tone in (([(68, 80), (84, 87), (72, 97)], .1), ([(84, 87), (101, 80), (96, 97)], -.02)):
        a.part(poly(*points), CLOTH, bevel=3, tone=tone, cast=False)
    for points, tone in (([(83, 90), (72, 85), (73, 98)], .08), ([(85, 90), (96, 85), (95, 98)], -.04)):
        a.part(poly(*points), VISOR, bevel=4, tone=tone, cast=False)
    a.part(oval(84, 91, 3.4, 3.8), VISOR, bevel=3, tone=.12, outline=1, cast=False)


def head(a):
    skull = oval(84, 52, 30, 27, 2.2) | oval(82, 66, 34, 18, 2.2)
    a.part(skull, HIDE, bevel=22, tone=.04, fall=.1)
    for x, y, r in ((106, 62, 2.6), (110, 55, 1.6), (101, 70, 1.6)):
        a.paint(oval(x, y, r, r) & skull, HIDE[2])

    # Cheeks pushed up by the grin.
    a.tint(oval(57, 66, 6, 4) & skull, HIDE[6], .45)
    a.tint(oval(105, 63, 5, 4) & skull, HIDE[5], .4)

    # Half shut, very pleased with itself, watching the hero.
    for cx, cy, rx, ry, slope in ((66, 54, 9, 7.5, 1), (92, 52.5, 8.5, 7, -1)):
        eye = oval(cx, cy, rx, ry)
        lid = poly((cx - 13, cy - 13), (cx + 13, cy - 13), (cx + 13, cy - 2 - 2 * slope), (cx - 13, cy - 2 + 2 * slope))
        open_eye = eye - lid
        a.ink(eye, 2)
        a.paint(eye & lid, HIDE[2])
        a.paint(open_eye, EYE)
        a.paint(oval(cx - 2, cy + 1, rx - 3.5, ry - 3) & open_eye, EYE_LIT)
        a.paint(oval(cx - 3, cy + 2, 1.8, 4.5) & open_eye, INK)
        a.dots(CHECK, (round(cx) - 5, round(cy) + 1), (round(cx) - 5, round(cy) + 2))
        a.line([(cx - rx, cy - 2 + 2 * slope * rx / 13), (cx + rx, cy - 2 - 2 * slope * rx / 13)], INK, 1)

    # A short snub nose.
    a.part(oval(77, 63, 5, 3.6), HIDE, bevel=3, tone=.14, outline=1, cast=False)
    a.dots(INK, (74, 65), (75, 65), (80, 65), (81, 65))

    # A salesman's grin, hitched up on the far side.
    mouth = poly((55, 68), (62, 71), (74, 71), (88, 69), (99, 65), (108, 58), (106, 68), (99, 76), (88, 81),
                 (74, 82), (63, 78))
    a.ink(mouth, 2)
    a.paint(mouth, (54, 8, 36))
    a.paint(oval(82, 81, 13, 6) & mouth, RUBBER[1])
    a.paint(oval(79, 80, 7, 3) & mouth, RUBBER[2])
    teeth = poly((55, 68), (62, 71), (74, 71), (88, 69), (99, 65), (108, 58), (106, 65), (98, 71), (87, 74),
                 (74, 76), (63, 74))
    a.paint(teeth & mouth, IVORY[4])
    a.paint({(x, y) for x, y in teeth & mouth if (x, y + 1) not in teeth}, IVORY[2])
    for x in (68, 76, 84, 92, 100):
        a.line([(x, 66), (x - 1, 76)], IVORY[1], 0, within=teeth & mouth)
    for points in ([(61, 72), (69, 72), (64, 81)], [(91, 72), (98, 69), (96, 79)]):
        fang = poly(*points)
        outline_only(a, fang)
        a.paint(fang, IVORY[4])
        a.paint({(x, y) for x, y in fang if (x + 1, y) not in fang}, IVORY[2])
    a.line([(52, 66), (55, 68), (58, 70)], INK, 0)
    a.line([(111, 56), (108, 58), (104, 60)], INK, 0)

def visor(a):
    """A proofreader's eyeshade, worn like a badge of office."""
    band = tube([(54, 41), (60, 31), (84, 28), (108, 31), (115, 43)], 2)
    a.part(band, VISOR, bevel=2, tone=-.2, outline=1, cast=False)
    brim = poly((53, 37), (66, 34), (86, 33), (104, 34), (114, 39), (108, 43), (94, 41), (78, 42), (62, 45),
                (50, 50), (43, 50), (44, 46))
    a.part(brim, VISOR, bevel=6, tone=.1)
    lip = poly((43, 49), (50, 50), (62, 45), (78, 42), (94, 41), (108, 43), (108, 45), (94, 44), (78, 45),
               (63, 48), (51, 53), (44, 52))
    a.ink(lip, 1)
    a.paint(lip, VISOR[4])
    a.line([(45, 50), (51, 52), (63, 47), (78, 44)], VISOR[5], 0, within=lip)
    a.line([(55, 40), (68, 37), (86, 36)], VISOR[4], 0, within=brim)
    clip = oval(104, 36, 3.2, 3.2)
    outline_only(a, clip)
    a.paint(clip, BRASS[3])
    a.dots(BRASS[4], (103, 35), (104, 35))


def sock(a, points, radius):
    """A striped knit sock pulled up over the forearm, with a ribbed mouth for the arm to go into."""
    path = curve(points, 120)
    (ex, ey), (px, py) = path[-1], path[-12]
    size = ((ex - px) ** 2 + (ey - py) ** 2) ** .5
    dx, dy = (ex - px) / size, (ey - py) / size
    shape = tube(points, radius, radius - 1, 120)
    shape = {(x, y) for x, y in shape if (x - ex) * dx + (y - ey) * dy <= 0 or (x - ex) ** 2 + (y - ey) ** 2 > 90}
    a.part(shape, CLOTH, bevel=7, tone=-.02)
    run = [0.0]
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        run.append(run[-1] + ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5)
    for x, y in shape:
        i = min(range(0, len(path), 2), key=lambda k: (x - path[k][0]) ** 2 + (y - path[k][1]) ** 2)
        if a.px[x, y] in CLOTH and run[i] % 9 >= 4.5:
            a.px[x, y] = STRIPE[CLOTH.index(a.px[x, y])]

    def at(along, across):
        return ex + dx * along - dy * across, ey + dy * along + dx * across

    wide = radius + .5
    rib = poly(at(-6, -wide), at(-6, wide), at(1, wide), at(1, -wide))
    a.part(rib, STRIPE, bevel=3, tone=.06, outline=1, cast=False)
    for across in range(-6, 8, 3):
        a.line([at(-5, across), at(0, across)], STRIPE[1], 0, within=rib)


def puppet(a, cx, cy, way, arm_end):
    """A sock with horns and button eyes, in the demon's own likeness. way is +1 to face right, -1 left."""

    def at(*points):
        return [(cx + way * x, cy + y) for x, y in points]

    def shape(*points):
        return poly(*at(*points))

    sock(a, [*at((-5, 3), (-7, 19)), arm_end], 8.5)

    # The thumb makes the lower jaw, the fingers the upper.
    jaw = shape((-10, 4), (1, 6), (12, 8), (15, 11), (11, 15), (1, 16), (-9, 12))
    a.part(jaw, FELT, bevel=5, tone=-.04, cast=False)
    mouth = shape((-6, 1), (15, -3), (14, 9), (0, 7))
    a.ink(mouth, 1)
    a.paint(mouth, (54, 8, 36))
    a.paint(tube(at((1, 6), (7, 6), (12, 7)), 2) & mouth, RUBBER[3])
    top = shape((-14, -2), (-12, -10), (-5, -14), (4, -13), (12, -9), (18, -5), (17, -1), (10, 0), (-2, 2),
                (-8, 7), (-14, 6))
    a.part(top, FELT, bevel=8, tone=.06, cast=False)
    seam(a, at((-13, 3), (-6, 0), (4, -3), (15, -3)), IVORY[2], top)
    for points in (at((-8, -11), (-11, -17), (-8, -21)), at((1, -13), (1, -18), (6, -21))):
        a.part(tube(points, 2.8, .5), IVORY, bevel=3, tone=.06, outline=1, cast=False)

    # Two mismatched buttons for eyes, each sewn through four holes.
    for x, y, r in ((-4, -7, 4.2), (6, -8, 3.3)):
        bx, by = round(cx + way * x), cy + y
        button = oval(bx, by, r, r)
        outline_only(a, button)
        a.paint(button, EYE_LIT)
        a.paint({(px, py) for px, py in button if (px + 1, py) not in button or (px, py + 1) not in button}, EYE)
        for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            a.px[bx + dx, by + dy] = INK


def verdict(a, cx, cy, foot):
    """A paddle that says yes, held up by a puppet that was always going to."""
    stick = tube([(cx, cy + 7), foot], 1.8)
    a.part(stick, BOARD, bevel=2, tone=.1, cast=False)
    disc = oval(cx, cy, 11, 11)
    a.part(disc, VISOR, bevel=6, tone=.12)
    rim = disc - oval(cx, cy, 9, 9)
    a.paint({(x, y) for x, y in rim if x - cx + y - cy < 2}, VISOR[5])
    a.paint({(x, y) for x, y in rim if x - cx + y - cy >= 2}, VISOR[2])
    tick = tube([(cx - 5, cy), (cx - 2, cy + 3)], 1.6) | tube([(cx - 2, cy + 3), (cx + 5, cy - 4)], 1.6)
    outline_only(a, tick, 1, VISOR[0])
    a.paint(tick, CHECK)


def corrector(path):
    a = Art(156, 168, 3)

    wing(a)
    old_page(a)
    eraser_tail(a)
    torso(a)

    # Both arms are thrown wide, each ending inside a sock.
    for points, tone in (([(64, 96), (52, 132), (31, 124)], .02), ([(108, 96), (118, 134), (132, 124)], -.06)):
        a.part(tube(points, 9, 6), HIDE, bevel=8, tone=tone)

    # Ears and horns are rooted behind the skull.
    ear(a, [(62, 50), (46, 46), (30, 35), (38, 56), (46, 65), (60, 68)],
        [(52, 54), (39, 44), (44, 58), (52, 62)], .02)
    ear(a, [(106, 49), (122, 53), (141, 48), (131, 61), (121, 67), (108, 69)],
        [(117, 56), (132, 53), (125, 61), (117, 63)], -.08)
    horn(a, [(66, 34), (46, 28), (44, 6), (57, 3)], .06)
    horn(a, [(102, 33), (122, 28), (124, 6), (111, 3)], -.05)

    correction(a)
    collar(a)
    head(a)
    visor(a)

    verdict(a, 17, 64, (17, 92))
    verdict(a, 138, 70, (141, 94))
    puppet(a, 22, 94, 1, (32, 123))
    puppet(a, 137, 95, -1, (129, 123))

    for x, y, size, color in ((27, 45, 2, EYE), (38, 108, 2, VISOR[4]), (121, 84, 2, VISOR[4]), (73, 9, 2, HIDE[5]),
                              (6, 82, 1, VISOR[4])):
        star(a, x, y, color, size)
    a.save(path)


# ---------------------------------------------------------------- what is left


def volume(a, x, top, width, bottom, ramp, number, worn=False):
    """One kept version, standing on the shelf with its number in brass pips."""
    book = rect(x, top, x + width, bottom)
    a.part(book, ramp, bevel=3, tone=.04, outline=1, cast=False)
    for y in (top + 2, bottom - 4):
        a.paint(rect(x, y, x + width, y + 1), BRASS[2] if worn else BRASS[4])
    mid = x + width // 2
    for i in range(number):
        a.paint(rect(mid - 1, top + 5 + i * 3, mid + 1, top + 7 + i * 3), IVORY[2] if worn else IVORY[4])
    if worn:
        a.dots(ramp[0], (x + 1, top + 9), (x + 2, top + 10), (x + width - 2, bottom - 7))


def keeper(a):
    """The demon again, cut down to size: it holds its correction and waits for someone else to check it."""
    # A stool to wait on.
    for leg in ([(118, 100), (115, 113)], [(142, 100), (146, 113)]):
        a.part(tube(leg, 2.4), BOARD, bevel=3, tone=-.02, cast=False)
    a.part(rect(111, 96, 150, 102), BOARD, bevel=3, tone=.06)

    # Tail hanging off the stool, with the rubber put away under it.
    a.part(tube([(140, 93), (156, 98), (152, 110), (143, 108)], 2.8, 1.6), HIDE, bevel=3, tone=-.04, cast=False)
    a.part(poly((144, 105), (139, 108), (144, 112), (146, 108)), HIDE, bevel=2, outline=1, cast=False)

    body = oval(130, 84, 13, 14, 2.2)
    a.part(body, HIDE, bevel=10, tone=.02)
    a.part(poly((119, 74), (127, 72), (129, 93), (118, 92)), VEST, bevel=4, tone=.06, outline=1, cast=False)
    a.part(poly((134, 72), (142, 74), (144, 92), (133, 93)), VEST, bevel=4, tone=-.04, outline=1, cast=False)
    for x, tone in ((121, .08), (137, -.02)):
        a.part(oval(x, 97, 7, 4.5, 2.4), HIDE, bevel=4, tone=tone, outline=1, cast=False)
        a.dots(IVORY[4], (x - 4, 99), (x - 1, 99), (x + 2, 99))

    # Head, bowed a little, ears drooping.
    a.part(poly((118, 56), (108, 60), (102, 68), (112, 68), (120, 66)), HIDE, bevel=4, tone=.02, cast=False)
    a.part(poly((142, 56), (150, 60), (154, 69), (145, 68), (140, 66)), HIDE, bevel=4, tone=-.08, cast=False)
    for points, tone in (([(121, 49), (112, 44), (116, 35)], .06), ([(138, 49), (148, 44), (144, 35)], -.04)):
        a.part(tube(points, 3.6, .6), IVORY, bevel=3, tone=tone, outline=1, cast=False)
    skull = oval(130, 58, 14, 13, 2.2)
    a.part(skull, HIDE, bevel=11, tone=.05)
    # Big hopeful eyes turned up toward whoever will read it.
    for x in (123, 135):
        eye = oval(x, 58, 4, 4.5)
        outline_only(a, eye)
        a.paint(eye, EYE)
        a.paint(oval(x - 1, 57, 2, 3) & eye, INK)
        a.dots(CHECK, (x - 2, 55), (x - 1, 55), (x - 2, 56))
    for points in ([(118, 52), (123, 50), (127, 49)], [(132, 49), (136, 50), (141, 52)]):
        a.line(points, HIDE[1], 0)
    a.line([(125, 67), (128, 65), (131, 65), (134, 67)], INK, 0)
    a.dots(IVORY[4], (132, 67))
    band = poly((117, 49), (122, 46), (130, 45), (138, 46), (143, 49), (137, 49), (130, 48), (123, 49))
    a.part(band, VISOR, bevel=2, tone=.14, outline=1, cast=False)

    # The correction, held carefully in both hands.
    letter = poly((119, 73), (140, 72), (141, 90), (120, 91))
    a.part(letter, PAGE, bevel=3, tone=.2)
    a.paint(letter, PAGE[4])
    for y, x1 in ((76, 136), (84, 137), (87, 132)):
        a.line([(123, y), (x1, y)], PAGE[1], 0, within=letter)
    a.line([(123, 80), (137, 80)], REDINK, 0, within=letter)
    for x, tone in ((119, .14), (141, .02)):
        hand = oval(x, 83, 4, 3.5)
        a.part(hand, HIDE, bevel=3, tone=tone, outline=1, cast=False)


def checklist(a):
    """Posted above it: a test and a review, both still to be signed by somebody else."""
    for x in (116, 144):
        a.line([(x, 12), (130, 4)], BRASS[2], 0)
    nail = oval(130, 4, 2.2, 2.2)
    outline_only(a, nail)
    a.paint(nail, BRASS[4])
    sheet = poly((109, 10), (151, 10), (151, 33), (146, 31), (141, 34), (134, 31), (127, 34), (120, 31), (114, 34),
                 (109, 32))
    a.part(sheet, PAGE, bevel=4, tone=.14)

    # A flask for the test.
    flask = rect(115, 14, 118, 16) | poly((115, 16), (117, 16), (120, 19), (120, 20), (112, 20), (112, 19))
    flask |= rect(114, 12, 119, 14)
    outline_only(a, flask)
    a.paint(flask, (196, 226, 240))
    a.paint(flask & rect(108, 18, 126, 21), STRIPE[3])
    a.dots(CHECK, (115, 16), (116, 14))
    # A magnifying glass for the review.
    handle = tube([(117, 28), (120, 31)], 1.2)
    outline_only(a, handle)
    a.paint(handle, BOARD[3])
    lens = oval(115, 27, 3, 3)
    outline_only(a, lens)
    a.paint(lens, BRASS[3])
    a.paint(oval(115, 27, 1.8, 1.8), (196, 226, 240))
    a.dots(CHECK, (114, 26))

    for top, right in ((13, 135), (23, 133)):
        a.line([(125, top + 4), (right, top + 4)], PAGE[1], 0)
        box = rect(139, top, 147, top + 8)
        a.paint(box, INK)
        a.paint(rect(141, top + 2, 146, top + 7), PAGE[5])


def records(a):
    """The shelf keeps every version, oldest first. Its top is level enough to stand on."""
    back = rect(24, 68, 100, 110)
    a.ink(back, 2)
    a.paint(back, (34, 22, 44))
    spines = ((27, 74, 9, FADED, 1, True), (37, 72, 10, OXBLOOD, 2, True), (48, 75, 9, MOSSY, 3, True),
              (58, 73, 10, NAVY, 4, False), (69, 71, 11, PLUMB, 5, False))
    for x, top, width, ramp, number, worn in spines:
        volume(a, x, top, width, 90, ramp, min(number, 4), worn)
    # A space left open for the next one.
    for y in range(74, 89, 3):
        a.paint(rect(84, y, 85, y + 2), BRASS[2])
        a.paint(rect(95, y, 96, y + 2), BRASS[2])
    for x in range(84, 96, 3):
        a.paint(rect(x, 74, x + 2, 75), BRASS[2])

    # Loose old pages, tied and kept, below.
    for x, width, lift in ((28, 22, 0), (54, 18, 3), (76, 20, 1)):
        for i, y in enumerate(range(96 + lift, 110, 3)):
            leaf = rect(x + i % 2, y, x + width - (i + 1) % 2, y + 3)
            a.ink(leaf, 1)
            a.paint(leaf, PAGE[3] if i % 2 else PAGE[2])
            a.paint(rect(x + i % 2, y, x + width - (i + 1) % 2, y + 1), PAGE[4])
        a.paint(rect(x + width // 2 - 1, 96 + lift, x + width // 2 + 2, 111), REDINK)

    for x0 in (18, 97):
        post = rect(x0, 67, x0 + 9, 111)
        a.part(post, BOARD, bevel=4, tone=-.02)
        a.line([(x0 + 4, 73), (x0 + 5, 88), (x0 + 4, 106)], BOARD[1], 0)
        a.part(rect(x0 - 2, 108, x0 + 11, 114), BOARD, bevel=3, tone=-.04)
    middle = rect(27, 90, 97, 94)
    a.part(middle, BOARD, bevel=2, tone=.04, cast=False)
    base = rect(27, 109, 97, 113)
    a.part(base, BOARD, bevel=2, tone=-.02, cast=False)
    top = poly((16, 62), (107, 62), (109, 64), (109, 68), (107, 70), (16, 70), (14, 68), (14, 64))
    a.part(top, BOARD, bevel=3, tone=.1)
    a.paint(rect(16, 62, 108, 64), BOARD[5])
    for x in range(26, 100, 22):
        a.line([(x, 66), (x + 9, 66)], BOARD[2], 0)


def notebook(a):
    """Sage's notebook, closed and handed on."""
    # A small reading stand at the near end.
    a.part(rect(5, 84, 11, 110), BOARD, bevel=3, tone=.0, cast=False)
    a.part(poly((1, 108), (15, 108), (17, 114), (-1, 114)), BOARD, bevel=3, tone=-.02, cast=False)
    a.part(rect(1, 79, 15, 85), BOARD, bevel=3, tone=.1)

    cover = poly((2, 58), (16, 55), (18, 77), (4, 79))
    a.part(cover, PLUMB, bevel=4, tone=.02)
    a.paint(poly((5, 76), (17, 74), (17, 76), (5, 78)), PAGE[4])
    a.line([(5, 59), (7, 76)], PLUMB[0], 0, within=cover)
    gem = oval(11, 66, 2.6, 3.4)
    outline_only(a, gem, 1, BRASS[2])
    a.paint(gem, STRIPE[3])
    a.dots(CHECK, (10, 64), (10, 65))
    a.part(poly((12, 77), (15, 77), (16, 92), (14, 89), (12, 93)), RUBBER, bevel=2, outline=1, cast=False)


def washed_sock(a, x, top, tone=0.0):
    """One retired puppet, pegged out by the cuff. Its button eyes are still on the toe."""
    leg = tube([(x, top + 2), (x, top + 14)], 3.6)
    stocking = leg | tube([(x, top + 14), (x, top + 19), (x - 8, top + 19)], 4, 4.2)
    a.part(stocking, CLOTH, bevel=4, tone=tone)
    for y in (top + 7, top + 12):
        a.part(rect(x - 6, y, x + 7, y + 2) & stocking, STRIPE, bevel=2, outline=0, cast=False, tone=.06)
    a.part(oval(x + 2, top + 20, 3, 3) & stocking, FELT, bevel=2, outline=0, cast=False)
    a.part({(px, py) for px, py in stocking if px <= x - 4}, FELT, bevel=3, outline=0, cast=False, tone=.1)
    for dx, lean in ((-9, -1), (-5, 1)):
        a.part(tube([(x + dx, top + 16), (x + dx + lean, top + 12)], 1.4, .4), IVORY, bevel=2, tone=.08, outline=1,
               cast=False)
    for dx in (-8, -4):
        button = rect(x + dx - 1, top + 17, x + dx + 2, top + 20)
        outline_only(a, button)
        a.paint(button, EYE_LIT)
        a.dots(INK, (x + dx, top + 18))
    a.part(rect(x - 4, top, x + 5, top + 4), STRIPE, bevel=2, outline=1, cast=False, tone=.06)
    peg = rect(x - 1, top - 3, x + 2, top + 2)
    a.ink(peg, 1)
    a.paint(peg, BOARD[5])
    a.paint(rect(x + 1, top - 3, x + 2, top + 2), BOARD[3])


def washing_line(a):
    """The two puppets that always agreed, washed out and pegged up to dry."""
    for x, low in ((3, 82), (31, 61)):
        a.part(rect(x - 1, 17, x + 2, low), BOARD, bevel=2, tone=.02, cast=False)
        knob = oval(x, 16, 2.4, 2.4)
        outline_only(a, knob)
        a.paint(knob, BRASS[3])
    rope = [(3, 20), (17, 28), (31, 20)]
    a.ink({(round(x), round(y)) for x, y in curve(rope, 80)}, 1)
    a.line(rope, PAGE[3], 0)
    washed_sock(a, 14, 25)
    washed_sock(a, 25, 26, -.06)


def shelf(path):
    a = Art(156, 116, 7)
    records(a)
    washing_line(a)
    notebook(a)
    checklist(a)
    keeper(a)

    # Grass coming back round the feet.
    for x, h in ((14, 8), (30, 4), (94, 5), (108, 8), (152, 6)):
        for dx, lean, level in ((-2, -3, 2), (0, 0, 3), (2, 3, 2)):
            a.line([(x + dx, 113), (x + dx + lean, 113 - h + abs(lean))], MOSSY[level], 0)
    for x, y, size in ((19, 10, 2), (103, 44, 2), (42, 50, 2), (154, 44, 2), (101, 14, 3)):
        star(a, x, y, LAMP[2], size)
    a.save(path)


if __name__ == "__main__":
    out = Path(sys.argv[1]) / "foes"
    corrector(out / "corrector.webp")
    shelf(out / "corrector-fallen.webp")
