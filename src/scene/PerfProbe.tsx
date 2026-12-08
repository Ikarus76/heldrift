import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import type { Mesh } from 'three';

/**
 * DEV-ONLY frame-budget probe (stage 5, commit B sanity aid). Renders nothing;
 * in dev builds publishes renderer.info + scene census every 2 s to
 * <html data-perf-stats> so the numbers are readable from any console or
 * automation tooling (draw calls, triangles, programs, textures, mesh/light
 * counts). Production builds skip the effect entirely.
 */
export function PerfProbe() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const write = () => {
      let meshes = 0;
      let lights = 0;
      scene.traverse((obj) => {
        if ((obj as Mesh).isMesh) meshes++;
        if ((obj as { isLight?: boolean }).isLight) lights++;
      });
      document.documentElement.dataset.perfStats = JSON.stringify({
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        programs: gl.info.programs?.length ?? 0,
        textures: gl.info.memory.textures,
        geometries: gl.info.memory.geometries,
        frame: gl.info.render.frame,
        meshes,
        lights,
      });
    };
    const iv = window.setInterval(write, 2000);
    write();
    return () => window.clearInterval(iv);
  }, [gl, scene]);

  return null;
}
