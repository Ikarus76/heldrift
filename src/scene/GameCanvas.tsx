import { Canvas } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import { BODY_IDS, STAR_SYSTEMS } from '../simulation/index.ts';
import { Sun } from './Sun.tsx';
import { Planet } from './bodies/Planet.tsx';
import { OrbitLine } from './bodies/OrbitLine.tsx';
import { AsteroidBelt } from './bodies/AsteroidBelt.tsx';
import { Station } from './station/Station.tsx';
import { FleetLayer } from './fleet/FleetLayer.tsx';
import { CameraRig } from './CameraRig.tsx';
import { Effects } from './Effects.tsx';
import { SpaceBackdrop } from './SpaceBackdrop.tsx';
import { SpaceEnvironment } from './materials/SpaceEnvironment.tsx';
import { PerfProbe } from './PerfProbe.tsx';

/** One sun per star system, placed at the system's world origin (stage 2). */
const REMOTE_LIGHT_INTENSITY = 1.1;

/**
 * Root of the 3D layer. Reads from the stores, never mutates game state.
 *
 * Colour management: the canvas stays `flat` (renderer tone mapping OFF) and
 * the ACES Filmic curve runs ONCE, at the end of the post chain, in Effects.
 * Enabling a renderer tone mapping here as well would double-tone-map.
 * `toneMappingExposure` feeds that post effect (three binds the renderer's
 * uniform into every program that declares it) — 1.1 is a mild lift, the
 * night-space mood must survive.
 */
export function GameCanvas() {
  return (
    <Canvas
      flat
      shadows
      style={{ position: 'absolute', inset: 0 }}
      camera={{ position: [0, 95, 185], fov: 50, near: 0.1, far: 4000 }}
      dpr={[1, 2]}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMappingExposure: 1.1 }}
    >
      <color attach="background" args={['#03050a']} />
      <SpaceEnvironment />
      <SpaceBackdrop />
      <ambientLight intensity={0.08} />
      <hemisphereLight args={['#4a6fa5', '#0b0d18', 0.35]} />
      <Stars radius={900} depth={150} count={7000} factor={5} saturation={0.35} fade speed={0.4} />

      {STAR_SYSTEMS.map((system, index) => (
        <Sun
          key={system.id}
          position={[system.worldOrigin.x, system.worldOrigin.y, system.worldOrigin.z]}
          lightIntensity={index === 0 ? 2.6 : REMOTE_LIGHT_INTENSITY}
        />
      ))}
      {BODY_IDS.map((id) => (
        <OrbitLine key={`orbit-${id}`} bodyId={id} />
      ))}
      {BODY_IDS.map((id) => (
        <Planet key={id} bodyId={id} />
      ))}
      <AsteroidBelt />
      <Station />
      <FleetLayer />

      <CameraRig />
      <Effects />
      <PerfProbe />
    </Canvas>
  );
}
