"""
AI Atlas — graph derivation + build-time geometry (Sprint 1b).

Reads pipeline/out/atlas.json, and emits:
  - graph.json          typed edges + territory metadata (hull paths, colors, centroids)
  - atlas.json (enriched in place with x, y, importance, glyph, unlocks)
  - map_preview.svg     a self-contained visual check of the procedural layout

Layout is a BUILD-TIME artifact: a deterministic two-pass force layout (territory
macro-layout, then cities within each territory) with collision resolution and
warm-start from any prior x/y. The browser never computes geometry.
"""
import json
import math
from pathlib import Path

import networkx as nx
import numpy as np
import shapely
from shapely.geometry import MultiPoint

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "pipeline" / "out"
SEED = 42

WORLD_W, WORLD_H = 1600.0, 1000.0
MARGIN = 90.0
BASE_R = 46.0          # territory radius ~ BASE_R * sqrt(cityCount)
CITY_MIN_DIST = 30.0   # min spacing between cities (collision)
HULL_RATIO = 0.35      # shapely concave_hull: higher = more convex
HULL_PAD = 26.0        # outward offset so coastline clears cities


def part_order(part: str) -> int:
    return 99 if part == "A" else int(part)


def resolve_collisions(pos, radii, gap, iters=60):
    """Iteratively push apart points whose circles overlap. Deterministic."""
    pos = pos.astype(float).copy()
    n = len(pos)
    for _ in range(iters):
        moved = False
        for i in range(n):
            for j in range(i + 1, n):
                d = pos[j] - pos[i]
                dist = float(np.hypot(*d))
                need = radii[i] + radii[j] + gap
                if dist < need:
                    if dist < 1e-6:
                        d = np.array([math.cos(i + j), math.sin(i + j)])
                        dist = 1.0
                    push = (need - dist) / 2.0
                    u = d / dist
                    pos[i] -= u * push
                    pos[j] += u * push
                    moved = True
        if not moved:
            break
    return pos


def normalize(coords, w, h, margin):
    """Fit a dict/array of 2D coords into the canvas with margin."""
    arr = np.array(coords, dtype=float)
    lo, hi = arr.min(axis=0), arr.max(axis=0)
    span = np.where(hi - lo < 1e-6, 1.0, hi - lo)
    arr = (arr - lo) / span
    arr[:, 0] = margin + arr[:, 0] * (w - 2 * margin)
    arr[:, 1] = margin + arr[:, 1] * (h - 2 * margin)
    return arr


def hsl(h, s, l):
    return f"hsl({h:.1f} {s}% {l}%)"


def hull_svg_path(points, pad):
    """Concave hull of city points -> padded, rounded -> SVG path string + bounds."""
    mp = MultiPoint([(float(x), float(y)) for x, y in points])
    try:
        hull = shapely.concave_hull(mp, ratio=HULL_RATIO)
    except Exception:
        hull = mp.convex_hull
    poly = hull.buffer(pad, join_style="round", quad_segs=6)
    if poly.geom_type != "Polygon" or poly.is_empty:
        poly = mp.convex_hull.buffer(pad + 14, join_style="round")
    xs, ys = poly.exterior.coords.xy
    pts = list(zip(xs, ys))
    d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"
    minx, miny, maxx, maxy = poly.bounds
    return d, {"minX": round(minx, 1), "minY": round(miny, 1),
               "maxX": round(maxx, 1), "maxY": round(maxy, 1)}


def main():
    atlas = json.loads((OUT / "atlas.json").read_text(encoding="utf-8"))
    by_id = {n["id"]: n for n in atlas}
    id_set = set(by_id)

    # --- edges (typed) + dangling ---
    edges, seen, dangling = [], set(), []
    for n in atlas:
        for p in n.get("prerequisites", []):
            if p["id"] in id_set:
                k = (p["id"], n["id"], "prerequisite")
                if k not in seen:
                    seen.add(k); edges.append({"source": p["id"], "target": n["id"], "type": "prerequisite"})
            else:
                dangling.append({"from": n["id"], "raw": p["id"], "field": "prerequisites"})
        for b in n.get("builds_toward", []):
            if b["id"] in id_set:
                k = (n["id"], b["id"], "builds_toward")
                if k not in seen:
                    seen.add(k); edges.append({"source": n["id"], "target": b["id"], "type": "builds_toward"})
            else:
                dangling.append({"from": n["id"], "raw": b["id"], "field": "builds_toward"})

    # --- importance: PageRank on the reversed prerequisite graph ---
    Gpre = nx.DiGraph()
    Gpre.add_nodes_from(sorted(id_set))
    for e in edges:
        if e["type"] == "prerequisite":
            Gpre.add_edge(e["source"], e["target"])
    pr = nx.pagerank(Gpre.reverse(copy=True), alpha=0.85) if Gpre.number_of_edges() else {i: 1.0 for i in id_set}
    mx = max(pr.values()) or 1.0
    importance = {i: pr.get(i, 0.0) / mx for i in id_set}

    # --- territories, ordered + colored (golden-angle) ---
    terr = {}
    for n in atlas:
        t = terr.setdefault(n["territory_id"], {"id": n["territory_id"], "name": n["territory"],
                                                "part": n["part"], "nodes": []})
        t["nodes"].append(n["id"])
    terr_ids = sorted(terr, key=lambda t: part_order(terr[t]["part"]))
    for idx, tid in enumerate(terr_ids):
        hue = (idx * 137.508) % 360
        terr[tid]["index"] = idx
        terr[tid]["accent_hsl"] = hsl(hue, 34, 55)
        terr[tid]["tint_hsl"] = hsl(hue, 22, 24)
        terr[tid]["_hue"] = hue

    # --- Pass A: territory macro-layout (weighted super-graph) ---
    T = nx.Graph()
    T.add_nodes_from(terr_ids)
    tw = {}
    for e in edges:
        a, b = by_id[e["source"]]["territory_id"], by_id[e["target"]]["territory_id"]
        if a != b:
            tw[(a, b)] = tw.get((a, b), 0) + 1
    for (a, b), w in tw.items():
        T.add_edge(a, b, weight=w + (T[a][b]["weight"] if T.has_edge(a, b) else 0))
    posA = nx.spring_layout(T, weight="weight", seed=SEED, k=1.4, iterations=200)
    cent = normalize([posA[t] for t in terr_ids], WORLD_W, WORLD_H, MARGIN + 60)
    radii = np.array([BASE_R * math.sqrt(len(terr[t]["nodes"])) for t in terr_ids])
    cent = resolve_collisions(cent, radii, gap=70.0, iters=120)
    centroids = {t: cent[i] for i, t in enumerate(terr_ids)}

    # --- Pass B: cities within each territory (warm-started) ---
    for ti, tid in enumerate(terr_ids):
        members = sorted(terr[tid]["nodes"])
        sub = nx.Graph(); sub.add_nodes_from(members)
        for e in edges:
            if e["source"] in members and e["target"] in members:
                sub.add_edge(e["source"], e["target"])
        warm = {m: (by_id[m].get("x"), by_id[m].get("y")) for m in members
                if by_id[m].get("x") is not None}
        init = {m: np.array(warm[m], float) for m in warm} or None
        lp = nx.spring_layout(sub, pos=init, seed=SEED + ti, k=0.9, iterations=160)
        local = normalize([lp[m] for m in members], 2.0, 2.0, 0.15) - 1.0  # [-1,1]^2
        rad = radii[ti] * 0.92
        coords = centroids[tid] + local * rad
        coords = resolve_collisions(coords, np.full(len(members), 1.0), gap=CITY_MIN_DIST, iters=80)
        for m, (x, y) in zip(members, coords):
            by_id[m]["x"], by_id[m]["y"] = round(float(x), 1), round(float(y), 1)

    # --- global uniform refit so everything sits inside the canvas ---
    order = [n["id"] for n in atlas]
    P = np.array([[by_id[m]["x"], by_id[m]["y"]] for m in order], float)
    lo, hi = P.min(0), P.max(0)
    s = min((WORLD_W - 2 * MARGIN) / max(hi[0] - lo[0], 1e-6),
            (WORLD_H - 2 * MARGIN) / max(hi[1] - lo[1], 1e-6))
    P = (P - lo) * s
    P += (np.array([WORLD_W, WORLD_H]) - P.max(0) - P.min(0)) / 2.0  # center
    for m, (x, y) in zip(order, P):
        by_id[m]["x"], by_id[m]["y"] = round(float(x), 1), round(float(y), 1)
    centroids = {t: np.array([float(np.mean([by_id[m]["x"] for m in terr[t]["nodes"]])),
                              float(np.mean([by_id[m]["y"] for m in terr[t]["nodes"]]))])
                 for t in terr_ids}

    # --- hulls + territory geometry ---
    for tid in terr_ids:
        pts = [(by_id[m]["x"], by_id[m]["y"]) for m in terr[tid]["nodes"]]
        path, bounds = hull_svg_path(pts, HULL_PAD)
        c = centroids[tid]
        terr[tid]["hullPath"] = path
        terr[tid]["bounds"] = bounds
        terr[tid]["centroid"] = {"x": round(float(c[0]), 1), "y": round(float(c[1]), 1)}
        terr[tid]["cityCount"] = len(terr[tid]["nodes"])
        terr[tid]["centroidAngle"] = round(math.atan2(c[1] - WORLD_H / 2, c[0] - WORLD_W / 2), 3)

    # --- glyph + unlocks + enrich atlas ---
    out_by_deg = {i: 0 for i in id_set}
    for e in edges:
        if e["type"] == "builds_toward":
            out_by_deg[e["source"]] += 1
    imp_sorted = sorted(importance.values(), reverse=True)
    hi = imp_sorted[max(0, int(len(imp_sorted) * 0.15) - 1)] if imp_sorted else 1.0
    for n in atlas:
        i = n["id"]
        n["importance"] = round(importance[i], 4)
        if importance[i] >= hi:
            n["glyph"] = "observatory"
        elif out_by_deg[i] >= 3:
            n["glyph"] = "library"
        elif out_by_deg[i] == 0:
            n["glyph"] = "port"
        else:
            n["glyph"] = "city"
        n["unlocks"] = sorted({b["id"] for b in n.get("builds_toward", []) if b["id"] in id_set})

    # --- emit ---
    (OUT / "atlas.json").write_text(json.dumps(atlas, ensure_ascii=False, indent=2), encoding="utf-8")
    graph = {
        "nodes": [{"id": n["id"], "title": n["title"], "territory_id": n["territory_id"],
                   "importance": n["importance"], "x": n["x"], "y": n["y"], "glyph": n["glyph"]}
                  for n in atlas],
        "edges": edges,
        "territories": [{k: v for k, v in terr[t].items() if not k.startswith("_") and k != "nodes"}
                        for t in terr_ids],
        "dangling": dangling,
    }
    (OUT / "graph.json").write_text(json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8")
    write_svg(atlas, by_id, terr, terr_ids, edges)

    # --- stats ---
    et = {}
    for e in edges:
        et[e["type"]] = et.get(e["type"], 0) + 1
    print(f"edges: {len(edges)}  ({et})   dangling: {len(dangling)}")
    print(f"territories: {len(terr_ids)}   nodes positioned: {len(atlas)}")
    top = sorted(atlas, key=lambda n: -n["importance"])[:8]
    print("\ntop importance:")
    for n in top:
        print(f"  {n['importance']:.3f}  {n['id']:>5}  {n['glyph']:<11} {n['title']}")
    print(f"\n  -> {OUT/'graph.json'}\n  -> {OUT/'atlas.json'} (enriched)\n  -> {OUT/'map_preview.svg'}")


def write_svg(atlas, by_id, terr, terr_ids, edges):
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WORLD_W:.0f} {WORLD_H:.0f}" '
             f'font-family="Georgia, serif">']
    parts.append(f'<rect width="{WORLD_W:.0f}" height="{WORLD_H:.0f}" fill="#0d0f14"/>')
    # territories (hull fills + coastline)
    for tid in terr_ids:
        t = terr[tid]
        parts.append(f'<path d="{t["hullPath"]}" fill="{t["accent_hsl"]}" fill-opacity="0.12" '
                     f'stroke="{t["accent_hsl"]}" stroke-opacity="0.55" stroke-width="2"/>')
    # roads (edges)
    for e in edges:
        a, b = by_id[e["source"]], by_id[e["target"]]
        col = "#c79a3e" if e["type"] == "prerequisite" else "#6f9bd1"
        dash = "" if e["type"] == "prerequisite" else ' stroke-dasharray="3 5"'
        parts.append(f'<line x1="{a["x"]}" y1="{a["y"]}" x2="{b["x"]}" y2="{b["y"]}" '
                     f'stroke="{col}" stroke-opacity="0.20" stroke-width="1"{dash}/>')
    # cities
    for n in atlas:
        r = 2.5 + n["importance"] * 7
        t = terr[n["territory_id"]]
        parts.append(f'<circle cx="{n["x"]}" cy="{n["y"]}" r="{r:.1f}" fill="{t["accent_hsl"]}" '
                     f'stroke="#0d0f14" stroke-width="1"/>')
    # territory labels
    for tid in terr_ids:
        t = terr[tid]; c = t["centroid"]
        parts.append(f'<text x="{c["x"]}" y="{t["bounds"]["minY"]-8:.1f}" fill="#e8c267" '
                     f'font-size="17" font-weight="700" text-anchor="middle" '
                     f'style="letter-spacing:0.04em">{t["name"]}</text>')
    parts.append("</svg>")
    (OUT / "map_preview.svg").write_text("\n".join(parts), encoding="utf-8")


if __name__ == "__main__":
    main()
