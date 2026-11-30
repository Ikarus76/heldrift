import { Color } from 'three';

/**
 * HDR colours (components > 1) are picked up by the bloom pass. Keep all glow
 * colours here so the visual language stays consistent.
 */
export const hdr = (hex: string, intensity: number): Color => new Color(hex).multiplyScalar(intensity);

export const GLOW = {
  cyan: hdr('#3ee8ff', 2.6),
  cyanSoft: hdr('#3ee8ff', 1.4),
  amber: hdr('#ffb547', 2.6),
  amberSoft: hdr('#ffb547', 1.4),
  violet: hdr('#c47bff', 3),
  green: hdr('#5dffa8', 2.4),
  greenSoft: hdr('#5dffa8', 1.4),
  red: hdr('#ff5470', 3),
  redSoft: hdr('#ff5470', 1.5),
  white: hdr('#ffffff', 2),
} as const;
