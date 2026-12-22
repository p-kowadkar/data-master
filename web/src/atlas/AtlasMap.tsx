import type { Concept } from './types';
import type { Placed } from './layout';
import { VIEW, layout, buildRegions, roadCurve, fogVector, prettyTarget } from './layout';
import { LandmarkGlyph } from './glyphs';

interface Props {
  concepts: Concept[];
  selectedId: string | null;
  currentId: string;
  capitalId: string;
  lockedIds: Set<string>;
  onSelect: (id: string) => void;
  viewBox: string;
}

function starPath(rOut: number, rIn: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? rIn : rOut;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ',' + (Math.sin(a) * r).toFixed(1) + ' ';
  }
  return d + 'Z';
}

export default function AtlasMap({ concepts, selectedId, currentId, capitalId, lockedIds, onSelect, viewBox }: Props) {
  const { placed, byId } = layout(concepts);
  const regions = buildRegions(placed);

  const roads = placed.flatMap((p) =>
    p.concept.roads
      .filter((r) => r.inSlice && r.direction === 'unlock')
      .map((r) => ({ from: p, to: byId.get(r.to), key: `${p.concept.id}->${r.to}` }))
      .filter((r) => r.to) as { from: Placed; to: Placed; key: string }[],
  );

  const fogs = placed.flatMap((p) =>
    p.concept.roads
      .filter((r) => !r.inSlice)
      .map((r) => {
        const v = fogVector(p.pos, r.to);
        return { key: `${p.concept.id}~>${r.to}`, from: p.pos, end: v.end, bend: v.bend, target: r.to, district: r.to === 'multi-head-attention' };
      }),
  );

  const current = byId.get(currentId);
  const capital = byId.get(capitalId);

  return (
    <svg className="atlas-svg" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label="AI Atlas world map">
      <defs>
        <radialGradient id="vignette" cx="50%" cy="46%" r="72%">
          <stop offset="56%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#04070e" stopOpacity="0.82" />
        </radialGradient>
        <linearGradient id="empireFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#26344f" />
          <stop offset="100%" stopColor="#161f33" />
        </linearGradient>
        <linearGradient id="foundFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e2f2b" />
          <stop offset="100%" stopColor="#12201d" />
        </linearGradient>
        <radialGradient id="medallion" cx="38%" cy="34%" r="80%">
          <stop offset="0%" stopColor="#1f2942" />
          <stop offset="100%" stopColor="#0b1220" />
        </radialGradient>
        <radialGradient id="aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e7c25c" stopOpacity="0.5" />
          <stop offset="48%" stopColor="#e7c25c" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#e7c25c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="capGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f0d27a" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#f0d27a" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#f0d27a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="fogBlob" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c4cfe0" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#c4cfe0" stopOpacity="0" />
        </radialGradient>
        <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency="0.013" numOctaves="3" seed="11" result="n" /><feColorMatrix in="n" type="saturate" values="0" /></filter>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" result="n" /><feColorMatrix in="n" type="saturate" values="0" /></filter>
        <filter id="soft" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id="fogBlur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="11" /></filter>

        {regions.map((reg) => (
          <radialGradient key={'sh' + reg.id} id={'shade-' + reg.id} gradientUnits="userSpaceOnUse" cx={reg.cx} cy={reg.cy} r={Math.max(reg.rx, reg.ry)}>
            <stop offset="0%" stopColor={reg.tone === 'empire' ? '#3a4d72' : '#2c443e'} stopOpacity="0.0" />
            <stop offset="62%" stopColor="#0a1020" stopOpacity="0.0" />
            <stop offset="100%" stopColor="#070c16" stopOpacity="0.4" />
          </radialGradient>
        ))}
        {regions.map((reg) => (
          <clipPath key={'cp' + reg.id} id={'clip-' + reg.id}><path d={reg.path} /></clipPath>
        ))}
        {fogs.map((f) => (
          <linearGradient key={'fg' + f.key} id={'fog-' + f.key} gradientUnits="userSpaceOnUse" x1={f.from.x} y1={f.from.y} x2={f.end.x} y2={f.end.y}>
            <stop offset="0%" stopColor="#c8a24a" stopOpacity="0.62" />
            <stop offset="55%" stopColor="#b9b07e" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#c4cfe0" stopOpacity="0" />
          </linearGradient>
        ))}
        {/* current & capital roles are conveyed by world treatment (aura+survey rings / star+sunburst), not text labels */}
      </defs>

      <rect x={0} y={0} width={VIEW.w} height={VIEW.h} fill="#0b111d" />

      {/* faint graticule (~ -55% strength) */}
      <g stroke="#c8a24a" strokeOpacity="0.024" strokeWidth="1">
        {Array.from({ length: 15 }, (_, i) => <line key={'v' + i} x1={(i + 1) * 100} y1={0} x2={(i + 1) * 100} y2={VIEW.h} />)}
        {Array.from({ length: 9 }, (_, i) => <line key={'h' + i} x1={0} y1={(i + 1) * 100} x2={VIEW.w} y2={(i + 1) * 100} />)}
      </g>

      {/* territories */}
      {regions.map((reg) => (
        <g key={reg.id} className="region">
          <path d={reg.path} fill="none" stroke={reg.tone === 'empire' ? '#5d7ba6' : '#56795f'} strokeWidth="11" opacity="0.22" filter="url(#soft)" />
          <path d={reg.path} fill={reg.tone === 'empire' ? 'url(#empireFill)' : 'url(#foundFill)'} />
          <g clipPath={`url(#clip-${reg.id})`}>
            <rect x={reg.cx - reg.rx - 20} y={reg.cy - reg.ry - 20} width={reg.rx * 2 + 40} height={reg.ry * 2 + 40} filter="url(#paper)" opacity="0.07" style={{ mixBlendMode: 'soft-light' }} />
            <rect x={reg.cx - reg.rx - 20} y={reg.cy - reg.ry - 20} width={reg.rx * 2 + 40} height={reg.ry * 2 + 40} fill={`url(#shade-${reg.id})`} />
          </g>
          {reg.contours.map((c, i) => (
            <path key={i} d={c} fill="none" stroke="#c8a24a" strokeOpacity={0.13 - i * 0.04} strokeWidth="1" strokeDasharray="3 6" />
          ))}
          <path d={reg.path} fill="none" stroke="#08111e" strokeOpacity="0.5" strokeWidth="6" transform="translate(0,3)" style={{ mixBlendMode: 'multiply' }} />
          <path d={reg.path} fill="none" stroke="#c8a24a" strokeOpacity="0.52" strokeWidth="2.4" />
          {(() => {
            const lines = reg.lines ?? [reg.label];
            const ruleY = reg.labelAt.y + 12 + (lines.length - 1) * 30;
            return (
              <>
                <text className="region-label" x={reg.labelAt.x} y={reg.labelAt.y} textAnchor="middle">
                  {lines.map((ln, i) => <tspan key={i} x={reg.labelAt.x} dy={i === 0 ? 0 : '1.08em'}>{ln.toUpperCase()}</tspan>)}
                </text>
                <line className="region-rule" x1={reg.labelAt.x - 116} y1={ruleY} x2={reg.labelAt.x + 116} y2={ruleY} />
              </>
            );
          })()}
        </g>
      ))}

      <rect x={0} y={0} width={VIEW.w} height={VIEW.h} filter="url(#grain)" opacity="0.04" style={{ mixBlendMode: 'soft-light' }} pointerEvents="none" />

      {/* in-slice roads — curved trails */}
      <g className="roads">
        {roads.map(({ from, to, key }, i) => {
          const dist = Math.hypot(to.pos.x - from.pos.x, to.pos.y - from.pos.y);
          const bend = (i % 2 === 0 ? -1 : 1) * Math.min(74, dist * 0.15);
          const d = roadCurve(from.pos, to.pos, bend);
          return (
            <g key={key}>
              <path d={d} className="road-bed" />
              <path d={d} className="road-top" />
              <path d={d} className="road-dash" />
            </g>
          );
        })}
      </g>

      {/* fog roads — trails dissolving into the unknown */}
      <g className="fogroads">
        {fogs.map(({ key, from, end, bend, target, district }) => {
          const d = roadCurve(from, end, bend);
          return (
            <g key={key}>
              {/* fog bank */}
              <circle cx={end.x} cy={end.y} r={62} fill="url(#fogBlob)" filter="url(#fogBlur)" opacity="0.5" />
              <circle cx={end.x + 16} cy={end.y - 10} r={44} fill="url(#fogBlob)" filter="url(#fogBlur)" opacity="0.7" />
              <circle cx={end.x - 18} cy={end.y + 8} r={36} fill="url(#fogBlob)" filter="url(#fogBlur)" opacity="0.55" />
              <path d={d} fill="none" stroke={`url(#fog-${key})`} strokeWidth="3.4" strokeDasharray="2 7" strokeLinecap="round" />
              {district && <circle cx={end.x} cy={end.y} r={34} className="district-ring" />}
              <text className="fog-label" x={end.x} y={end.y + (district ? -4 : 3)} textAnchor="middle">{prettyTarget(target)}</text>
              <text className="fog-sub" x={end.x} y={end.y + 14} textAnchor="middle">{district ? 'uncharted district' : 'beyond the slice ›'}</text>
            </g>
          );
        })}
      </g>

      {/* places */}
      <g className="nodes">
        {placed.map(({ concept, pos }) => {
          const isCurrent = concept.id === currentId;
          const isCapital = concept.id === capitalId;
          const isSelected = concept.id === selectedId;
          const isLocked = lockedIds.has(concept.id);
          const R = isCapital ? 34 : isCurrent ? 31 : 22;
          const gs = (R * 0.74) / 12;
          return (
            <g
              key={concept.id}
              className={'place' + (isCurrent ? ' is-current' : '') + (isSelected ? ' is-selected' : '') + (isLocked ? ' is-locked' : '')}
              transform={`translate(${pos.x},${pos.y})`}
              onClick={isLocked ? undefined : () => onSelect(concept.id)}
              onKeyDown={isLocked ? undefined : (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelect(concept.id);
                }
              }}
              role="button"
              tabIndex={isLocked ? -1 : 0}
              aria-disabled={isLocked}
              aria-label={isLocked ? `${concept.name} (locked)` : concept.name}
            >
              {isCurrent && !isLocked && <circle r={56} fill="url(#aura)" />}
              {isCapital && !isLocked && <circle r={60} fill="url(#capGlow)" />}

              {isCapital && !isLocked && (
                <g className="sunburst">
                  {Array.from({ length: 18 }, (_, i) => {
                    const a = (i / 18) * Math.PI * 2;
                    return <line key={i} x1={Math.cos(a) * (R + 7)} y1={Math.sin(a) * (R + 7)} x2={Math.cos(a) * (R + 17)} y2={Math.sin(a) * (R + 17)} />;
                  })}
                </g>
              )}
              {isCurrent && !isLocked && <circle r={R + 14} className="survey-ring" />}
              {isCurrent && !isLocked && <circle r={R + 24} className="survey-ring pulse" />}
              {isCapital && !isLocked && <circle r={R + 10} className="capital-ring" />}
              {isSelected && !isLocked && <circle r={R + 7} className="select-ring" />}
              {isLocked && <circle r={R + 9} className="district-ring" />}

              <circle r={R} fill="url(#medallion)" stroke="#c8a24a" strokeWidth={isCurrent || isCapital ? 2.4 : 1.8} opacity={isLocked ? 0.4 : 1} />
              <g transform={`scale(${gs})`} opacity={isLocked ? 0.4 : 1}><LandmarkGlyph type={concept.type} /></g>

              {isCapital && !isLocked && <path d={starPath(8, 3.2)} transform={`translate(0,${-R - 15})`} className="capital-star" />}

              {/* name banner */}
              <g transform={`translate(0,${R + 16})`} opacity={isLocked ? 0.55 : 1}>
                <rect className="name-bg" x={-(nameW(concept.name) / 2)} y={-13} width={nameW(concept.name)} height={22} rx={4} />
                <text className="name" y={2} textAnchor="middle">{concept.name}</text>
              </g>
              {isLocked && <text className="fog-sub" y={R + 34} textAnchor="middle">locked ›</text>}

              {isCapital && !isLocked && <text className="capital-tag" y={-R - 31} textAnchor="middle">CAPITAL</text>}
            </g>
          );
        })}
      </g>

      {/* compass rose */}
      <g className="compass" transform="translate(128,876)">
        <circle r={46} className="compass-ring" />
        <circle r={36} className="compass-ring2" />
        <path d="M0,-44 L7,0 L0,44 L-7,0 Z" className="compass-needle-ns" />
        <path d="M-44,0 L0,-6 L44,0 L0,6 Z" className="compass-needle-ew" />
        <text className="compass-n" y={-50} textAnchor="middle">N</text>
      </g>

      <rect x={0} y={0} width={VIEW.w} height={VIEW.h} fill="url(#vignette)" pointerEvents="none" />
    </svg>
  );
}

function nameW(name: string): number { return Math.max(64, name.length * 8.4 + 22); }
