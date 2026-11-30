import { Canvas } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import { BODY_IDS } from '../simulation/index.ts';
import { Sun } from './Sun.tsx';
import { Planet } from './bodies/Planet.tsx';
import { OrbitLine } from './bodies/OrbitLine.tsx';
import { AsteroidBelt } from './bodies/AsteroidBelt.tsx';
import { Station } from './station/Station.tsx';
import { FleetLayer } from './fleet/FleetLayer.tsx';
import { CameraRig } from './CameraRig.tsx';
import { Effects } from './Effects.tsx';
import { SpaceBackdrop } from './SpaceBackdrop.tsx';

/** Root of the 3D layer. Reads from the stores, never mutates game state. */
export function GameCanvas() {
  return (
    <Canvas
      flat
      style={{ position: 'absolute', inset: 0 }}
      camera={{ position: [0, 95, 185], fov: 50, near: 0.1, far: 4000 }}
      dpr={[1, 2]}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#03050a']} />
      <SpaceBackdrop />
      <ambientLight intensity={0.08} />
      <hemisphereLight args={['#4a6fa5', '#0b0d18', 0.35]} />
      <Stars radius={900} depth={150} count={7000} factor={5} saturation={0.35} fade speed={0.4} />

      <Sun />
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
    </Canvas>
  );
}
