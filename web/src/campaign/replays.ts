import type scrolls from './repairs.json';
import { message } from './CrystalMessage';
import { forge } from './ForgeStrikes';
import { gate } from './GateLanterns';
import { around, fading } from './GiantLayers';
import type { Replay } from './replay';
import { visor } from './VisorMap';

// TypeScript rejects this table if a scroll in repairs.json has no replay.
export const replays: Record<keyof typeof scrolls, Replay> = {
  '3.1': visor,
  '3.2': gate,
  '3.3': message,
  '3.7': forge,
  '3.8a': fading,
  '3.8': around,
};
