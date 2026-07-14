import type { NodeType } from './types';

/**
 * The capped landmark kit: ONE glyph per node type, reused for every node of
 * that type. No bespoke per-node art. No seventh glyph.
 *   foundation → Obelisk · representation → Archive · mechanism → Observatory
 *   structure → Forge · architecture → Citadel
 * Each glyph draws in a local frame of roughly [-12, 12], gold line-art.
 */

export const LANDMARK_LABEL: Record<NodeType, string> = {
  foundation: 'Obelisk',
  representation: 'Archive',
  mechanism: 'Observatory',
  structure: 'Forge',
  architecture: 'Citadel',
};

export function LandmarkGlyph({ type }: { type: NodeType }) {
  const stroke = 'var(--gold)';
  const common = {
    fill: 'none',
    stroke,
    strokeWidth: 1.6,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
  switch (type) {
    case 'foundation': // Obelisk — a standing monument
      return (
        <g {...common}>
          <path d="M0,-12 L3.4,7 L-3.4,7 Z" />
          <path d="M-6,7 H6" />
          <path d="M-7.5,10 H7.5" />
          <path d="M0,-7 V3" strokeWidth={1} opacity={0.7} />
        </g>
      );
    case 'representation': // Archive — a columned hall of records
      return (
        <g {...common}>
          <path d="M-9.5,-2 L0,-9 L9.5,-2 Z" />
          <path d="M-9,9 H9" />
          <path d="M-6,-2 V8 M-2,-2 V8 M2,-2 V8 M6,-2 V8" />
          <path d="M-9.5,-2 H9.5" />
        </g>
      );
    case 'mechanism': // Observatory — domed tower with a sky-slit
      return (
        <g {...common}>
          <path d="M-8,4 A8,8 0 0 1 8,4" />
          <path d="M-8,4 V10 H8 V4" />
          <path d="M0,-4 V4" strokeWidth={1.1} />
          <circle cx={0} cy={-4.6} r={1.4} fill={stroke} stroke="none" />
          <path d="M-9.5,10 H9.5" />
        </g>
      );
    case 'structure': // Forge — an anvil
      return (
        <g {...common}>
          <path d="M-9,0 H9 L6,4 H1 L0.5,5.5 H-1 L-1.5,4 H-5 Z" />
          <path d="M-3,5.5 H3 V10 H-3 Z" />
          <path d="M-7,10 H7" />
        </g>
      );
    case 'architecture': // Citadel — a crenellated keep
      return (
        <g {...common}>
          <path d="M-10,10 V-1 H-7 V-4 H-4 V-1 H-1 V-5 H1 V-1 H4 V-4 H7 V-1 H10 V10 Z" />
          <path d="M-3.5,10 V3 H3.5 V10" />
          <path d="M-11,10 H11" />
        </g>
      );
  }
}
