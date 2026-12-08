import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  PMREMGenerator,
  SRGBColorSpace,
} from 'three';

/**
 * Tiny procedural space environment for PBR reflections: one equirectangular
 * gradient canvas, PMREM-baked once. Gives metals something believable to
 * mirror without shipping an HDRI (SWAP SLOT: load a PolyHaven night-sky HDR
 * here later — same `.environment` hand-off, everything else unchanged).
 */
function gradientEquirect(w = 256, h = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c1428'); // zenith: faint blue nebula haze
  grad.addColorStop(0.45, '#060a16');
  grad.addColorStop(0.55, '#05060c'); // horizon dip
  grad.addColorStop(1, '#020308'); // nadir: near-black
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // warm glow blob, upper-left quadrant: stands in for the home sun's bounce
  const glow = ctx.createRadialGradient(w * 0.22, h * 0.3, 2, w * 0.22, h * 0.3, h * 0.55);
  glow.addColorStop(0, 'rgba(255,190,120,0.55)');
  glow.addColorStop(0.4, 'rgba(200,120,60,0.18)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // cold counter-glow, opposite side
  const cool = ctx.createRadialGradient(w * 0.78, h * 0.62, 2, w * 0.78, h * 0.62, h * 0.45);
  cool.addColorStop(0, 'rgba(80,140,255,0.20)');
  cool.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, w, h);
  // sparse pin-point stars so metal highlights have sharp anchors
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h * 0.55;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.7})`;
    ctx.fillRect(x, y, 1, 1);
  }
  return canvas;
}

/** Applies the PMREM-baked environment to the scene; cleans up on unmount. */
export function SpaceEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    const sky = new CanvasTexture(gradientEquirect());
    sky.colorSpace = SRGBColorSpace;
    sky.mapping = EquirectangularReflectionMapping;
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromEquirectangular(sky).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
    pmrem.dispose();
    sky.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  return null;
}
