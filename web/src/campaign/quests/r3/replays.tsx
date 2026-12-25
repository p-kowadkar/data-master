import type scrolls from './scrolls.json';
import type { Replay } from '../../replay';
import { message } from './CrystalMessage';
import { forge } from './ForgeStrikes';
import { gate } from './GateLanterns';
import { around, fading } from './GiantLayers';
import { visor } from './VisorMap';
import './style.css';

export default {
  '3.1': visor,
  '3.2': gate,
  '3.3': message,
  '3.7': forge,
  '3.8a': fading,
  '3.8': around,
} satisfies Record<keyof typeof scrolls, Replay>;
