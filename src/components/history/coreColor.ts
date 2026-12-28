import { colorAt } from '../../../components/EmotionWheel';
import { EMOTIONS } from '../../data/emotions';

const cache = new Map<string, string>();

/**
 * The wheel's color for a core emotion id ("joy", "anger", ...). Used only for
 * small swatches and dots; text stays ink so it meets contrast in both schemes.
 */
export function coreColor(coreId: string, scheme: 'light' | 'dark'): string | null {
  const cacheKey = `${scheme}:${coreId}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const i = EMOTIONS.findIndex((e) => e.name.toLowerCase() === coreId.toLowerCase());
  if (i < 0) return null;
  const angle = (90 - i * 60 + 360) % 360;
  const color = colorAt(angle, 'core', true, true, false, scheme);
  cache.set(cacheKey, color);
  return color;
}
