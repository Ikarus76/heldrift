import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D } from 'three';
import { BODIES } from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { createRng, gaussian } from '../utils/noise.ts';
import { ASTEROID_ASSETS, loadAsteroidInstance } from './asteroidAssets.ts';

const ASTEROID_COUNT = 900;
const BELT_HALF_WIDTH = 3.2;
const BELT_HALF_HEIGHT = 0.7;

/**
 * Decorative instanced asteroid field around the Kessler orbit. It co-rotates
 * with the Kessler anchor body, which is the actual (clickable) game target.
 *
 * PERFORMANCE STRATEGY:
 * - Each GLB is parsed exactly once per URL; the decoded scene is cached
 *   forever (module-level Map). Geometry buffers and textures are shared.
 * - Per asteroid instance we hand out `scene.clone(true)`. three's Object3D
 *   clone SHARES geometry, materials and textures (only transforms/names
 *   are copied), so a clone costs a handful of small objects, not a GPU
 *   upload. Do NOT use SkeletonUtils/deep-material clones here.
 * - While a GLB loads (or if it fails) AsteroidBelt falls back to the existing
 *   primitive geometry, so belts never disappear.
 */
export function AsteroidBelt() {
  const orbit = BODIES.kessler.orbit;
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const [asteroidInstances, setAsteroidInstances] = useState<Object3D[]>([]);
  const [loadingFailed, setLoadingFailed] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    
    const loadAsteroids = async () => {
      try {
        const promises = [];
        const rng = createRng(1337);
        
        for (let i = 0; i < ASTEROID_COUNT; i++) {
          const assetIndex = Math.floor(rng() * ASTEROID_ASSETS.length);
          const asset = ASTEROID_ASSETS[assetIndex];
          promises.push(loadAsteroidInstance(asset.url));
        }
        
        const instances = await Promise.all(promises);
        if (!isCancelled) {
          setAsteroidInstances(instances.filter(instance => instance !== null) as Object3D[]);
        }
      } catch (err) {
        console.error('Failed to load asteroid models, falling back to primitives:', err);
        setLoadingFailed(true);
      }
    };
    
    loadAsteroids();
    
    return () => {
      isCancelled = true;
    };
  }, []);

  useFrame(() => {
    if (spinRef.current) spinRef.current.rotation.y = -(getRenderSimTime() / orbit.period) * Math.PI * 2;
    
    if (groupRef.current && asteroidInstances.length > 0) {
      const rng = createRng(1337);
      const dummy = new Object3D();
      
      for (let i = 0; i < asteroidInstances.length; i++) {
        const angle = rng() * Math.PI * 2;
        const radius = orbit.semiMajorAxis + gaussian(rng) * BELT_HALF_WIDTH * 0.5;
        dummy.position.set(Math.cos(angle) * radius, gaussian(rng) * BELT_HALF_HEIGHT * 0.5, Math.sin(angle) * radius);
        dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
        const sizeVariation = 0.6 + rng() * 0.8; // ±40% around 1.0
        dummy.scale.set(sizeVariation, sizeVariation, sizeVariation);
        dummy.updateMatrixWorld(true);
        asteroidInstances[i].position.copy(dummy.position);
        asteroidInstances[i].rotation.set(dummy.rotation.x, dummy.rotation.y, dummy.rotation.z);
        asteroidInstances[i].scale.multiplyScalar(sizeVariation);
      }
    }
  });

  if (loadingFailed || asteroidInstances.length === 0) {
    return (
      <group rotation={[orbit.inclination, 0, 0]}>
        <group ref={spinRef}>
          <PrimitiveAsteroidBelt count={ASTEROID_COUNT} orbit={orbit} />
        </group>
      </group>
    );
  }

  return (
    <group rotation={[orbit.inclination, 0, 0]}>
      <group ref={spinRef}>
        <group ref={groupRef}>
          {asteroidInstances.map((instance, index) => (
            <primitive key={index} object={instance} />
          ))}
        </group>
      </group>
    </group>
  );
}

/**
 * Fallback primitive-based asteroid belt for when GLB loading fails.
 */
function PrimitiveAsteroidBelt({ count, orbit }: { count: number; orbit: any }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rng = createRng(1337);
    const dummy = new Object3D();
    const color = new Color();

    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = orbit.semiMajorAxis + gaussian(rng) * BELT_HALF_WIDTH * 0.5;
      dummy.position.set(Math.cos(angle) * radius, gaussian(rng) * BELT_HALF_HEIGHT * 0.5, Math.sin(angle) * radius);
      dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
      const size = 0.12 + rng() ** 3 * 0.8;
      dummy.scale.set(size * (0.7 + rng() * 0.6), size * (0.6 + rng() * 0.5), size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.07 + rng() * 0.04, 0.12 + rng() * 0.1, 0.22 + rng() * 0.2);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [orbit.semiMajorAxis]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} raycast={() => null}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial flatShading roughness={0.95} metalness={0.05} />
    </instancedMesh>
  );
}
