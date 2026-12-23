import type { Concept, Road } from './types';

export interface Pt { x: number; y: number }

export const VIEW = { w: 1600, h: 1000 };

/* ------------------------------------------------------------------ *
 * Seeded PRNG (mulberry32) — deterministic coastlines across renders.
 * ------------------------------------------------------------------ */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 * KIT ASSET — the "Attention Route" journey spline (waypoints define
 * the trail shape). Node positions are DERIVED by distributing
 * route-ordered nodes along this spline.
 * ------------------------------------------------------------------ */
const ROUTE_WAYPOINTS: Pt[] = [
  { x: 232, y: 742 },
  { x: 430, y: 716 },
  { x: 648, y: 612 },
  { x: 906, y: 512 },
  { x: 1132, y: 402 },
  { x: 1344, y: 250 },
];

function crSeg(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function sampleRoute(t: number, pts: Pt[] = ROUTE_WAYPOINTS): Pt {
  const n = pts.length - 1;
  const u = Math.max(0, Math.min(0.999999, t)) * n;
  const seg = Math.min(Math.floor(u), n - 1);
  const lt = u - seg;
  return crSeg(pts[Math.max(seg - 1, 0)], pts[seg], pts[seg + 1], pts[Math.min(seg + 2, pts.length - 1)], lt);
}

/* DATA-DRIVEN route order: start at the node with no in-slice prerequisite,
 * then walk in-slice `unlock` edges. */
export function routeOrder(concepts: Concept[]): Concept[] {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const hasInSlicePrereq = (c: Concept) => c.roads.some((r) => r.inSlice && r.direction === 'prerequisite');
  const start = concepts.find((c) => !hasInSlicePrereq(c)) ?? concepts[0];
  const order: Concept[] = [];
  const seen = new Set<string>();
  let cur: Concept | undefined = start;
  while (cur && !seen.has(cur.id)) {
    order.push(cur);
    seen.add(cur.id);
    const next: Road | undefined = cur.roads.find((r) => r.inSlice && r.direction === 'unlock');
    cur = next ? byId.get(next.to) : undefined;
  }
  for (const c of concepts) if (!seen.has(c.id)) order.push(c);
  return order;
}

/*
 * A node is locked if some earlier node on the route has a gate that hasn't
 * been passed yet -- generalizes past this one gate without hardcoding ids:
 * add a gate anywhere along a future route and everything downstream of it
 * locks the same way. The gated node itself is never locked (you have to be
 * able to reach it to attempt the gate); only what comes after it.
 */
export function computeLockedIds(ordered: Concept[], passedGateConceptIds: Set<string>): Set<string> {
  const locked = new Set<string>();
  let blocked = false;
  for (const c of ordered) {
    if (blocked) locked.add(c.id);
    if (c.gate && !passedGateConceptIds.has(c.id)) blocked = true;
  }
  return locked;
}

export interface Placed { concept: Concept; pos: Pt; t: number; index: number }

export function layout(concepts: Concept[]): { placed: Placed[]; byId: Map<string, Placed> } {
  const ordered = routeOrder(concepts);
  const n = ordered.length;
  const placed = ordered.map((concept, index) => {
    const t = n === 1 ? 0 : index / (n - 1);
    return { concept, pos: sampleRoute(t), t, index };
  });
  return { placed, byId: new Map(placed.map((p) => [p.concept.id, p])) };
}

/* ------------------------------------------------------------------ *
 * Organic procedural landmasses — ONE generator, reused per territory.
 * A territory's coastline is grown around the nodes that belong to it
 * (concept.territory), so region geometry is data-driven too.
 * ------------------------------------------------------------------ */
const REGION_META: Record<string, { label: string; lines?: string[]; tone: 'found' | 'empire'; seed: number; pad: number; bulk: number; ext: number; labelLift: number }> = {
  // empire first so it draws UNDER the smaller math region (never occludes it)
  'foundation-model-empire': { label: 'Foundation Model Empire', tone: 'empire', seed: 90211, pad: 110, bulk: 168, ext: 86, labelLift: 150 },
  'mathematical-foundations': { label: 'Mathematical Foundations', lines: ['Mathematical', 'Foundations'], tone: 'found', seed: 4127, pad: 166, bulk: 0, ext: 0, labelLift: 96 },
};

function closedSmooth(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} `;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} `;
  }
  return d + 'Z';
}

export interface Region {
  id: string; label: string; lines?: string[]; tone: 'found' | 'empire';
  path: string; contours: string[]; labelAt: Pt; cx: number; cy: number; rx: number; ry: number; seed: number;
}

export function buildRegions(placed: Placed[]): Region[] {
  const out: Region[] = [];
  for (const [tid, meta] of Object.entries(REGION_META)) {
    const members = placed.filter((p) => p.concept.territory === tid);
    const nodePts = members.length ? members.map((m) => m.pos) : [{ x: 800, y: 500 }];
    const cx = nodePts.reduce((s, p) => s + p.x, 0) / nodePts.length;
    const cy = nodePts.reduce((s, p) => s + p.y, 0) / nodePts.length;

    // Anchors the coastline must enclose: the member nodes, plus (for
    // multi-node territories) perpendicular "bulk" anchors that widen the land
    // into a belly and along-axis extensions past the end nodes. The coast is
    // the padded support hull of these anchors, so it hugs the route and the
    // two territories don't balloon into one another.
    const anchors: Pt[] = nodePts.map((p) => ({ x: p.x, y: p.y }));
    if (nodePts.length >= 2) {
      const a = nodePts[0], b = nodePts[nodePts.length - 1];
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const dir = { x: dx / L, y: dy / L };
      const perp = { x: -dir.y, y: dir.x };
      anchors.push({ x: cx + perp.x * meta.bulk, y: cy + perp.y * meta.bulk });
      anchors.push({ x: cx - perp.x * meta.bulk, y: cy - perp.y * meta.bulk });
      anchors.push({ x: a.x - dir.x * meta.ext, y: a.y - dir.y * meta.ext });
      anchors.push({ x: b.x + dir.x * meta.ext, y: b.y + dir.y * meta.ext });
    }

    const rand = mulberry32(meta.seed);
    const H = [
      { k: 2, a: 0.09, p: rand() * 6.2832 },
      { k: 3, a: 0.06, p: rand() * 6.2832 },
      { k: 5, a: 0.038, p: rand() * 6.2832 },
      { k: 7, a: 0.026, p: rand() * 6.2832 },
    ];
    const N = 60;
    const ring = (scale: number): Pt[] => {
      const arr: Pt[] = [];
      for (let i = 0; i < N; i++) {
        const th = (i / N) * 6.28318;
        const ct = Math.cos(th), st = Math.sin(th);
        let maxProj = 0;
        for (const p of anchors) {
          const proj = (p.x - cx) * ct + (p.y - cy) * st;
          if (proj > maxProj) maxProj = proj;
        }
        let wob = 0;
        for (const h of H) wob += h.a * Math.sin(h.k * th + h.p);
        const base = maxProj + meta.pad;
        // outward-biased wobble; hard floor guarantees every node stays inland
        const r = Math.max(base * (1 + wob), maxProj + meta.pad * 0.4) * scale;
        arr.push({ x: cx + ct * r, y: cy + st * r });
      }
      return arr;
    };

    const boundary = ring(1);
    const rx = Math.max(...boundary.map((p) => Math.abs(p.x - cx)));
    const ry = Math.max(...boundary.map((p) => Math.abs(p.y - cy)));

    out.push({
      id: tid,
      label: meta.label,
      lines: meta.lines,
      tone: meta.tone,
      path: closedSmooth(boundary),
      contours: [closedSmooth(ring(0.8)), closedSmooth(ring(0.6))],
      labelAt: { x: cx, y: cy - meta.labelLift },
      cx, cy, rx, ry, seed: meta.seed,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Curved roads — Bezier trails, not straight graph connectors.
 * ------------------------------------------------------------------ */
export function roadCurve(a: Pt, b: Pt, bend: number): string {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const c1 = { x: a.x + dx * 0.3 + nx * bend, y: a.y + dy * 0.3 + ny * bend };
  const c2 = { x: a.x + dx * 0.7 + nx * bend * 0.9, y: a.y + dy * 0.7 + ny * bend * 0.9 };
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}

/* Fog-road directions for out-of-slice targets — short stubs trailing
 * off the visible slice toward a map edge. */
const FOG_DIR: Record<string, { angle: number; len: number; bend: number }> = {
  tokenization: { angle: 152, len: 210, bend: 34 },
  'positional-encoding': { angle: -82, len: 196, bend: -30 },
  'feed-forward-network': { angle: 26, len: 214, bend: 30 },
  'multi-head-attention': { angle: -36, len: 182, bend: -22 },
};

export function fogVector(from: Pt, target: string): { end: Pt; bend: number } {
  const cfg = FOG_DIR[target] ?? { angle: (hash(target) % 360) - 180, len: 190, bend: 24 };
  const rad = (cfg.angle * Math.PI) / 180;
  return {
    end: {
      x: clamp(from.x + Math.cos(rad) * cfg.len, 54, VIEW.w - 54),
      y: clamp(from.y + Math.sin(rad) * cfg.len, 64, VIEW.h - 64),
    },
    bend: cfg.bend,
  };
}

function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }
function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

export function prettyTarget(id: string): string {
  return id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
