import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { AdditiveBlending, BackSide, DoubleSide, type Group, type Mesh } from 'three';
import type * as THREE from 'three';
import { BODIES, getBodyPosition, isOutpostActive, type BodyId } from '../../simulation/index.ts';
import { useGameStore } from '../../store/gameStore.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { bodyName } from '../../i18n/names.ts';
import { BODY_VISUALS } from '../bodyVisuals.ts';
import { createPlanetGeometry } from '../utils/planetGeometry.ts';
import { loadPlanetTexture } from '../utils/textureLoader.ts';
import { ColonyRing } from './ColonyRing.tsx';
import { OutpostRing } from './OutpostRing.tsx';
import { SelectionMarker } from './SelectionMarker.tsx';
import { SceneLabel } from './SceneLabel.tsx';

const TWO_PI = Math.PI * 2;

/** A single orbiting body. Its position is a pure function of sim time. */
export function Planet({ bodyId }: { bodyId: BodyId }) {
  const body = BODIES[bodyId];
  const visual = BODY_VISUALS[bodyId];
  const groupRef = useRef<Group>(null);
  const spinRef = useRef<Mesh>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  // Load texture when component mounts
  useEffect(() => {
    loadPlanetTexture(bodyId).then(setTexture);
  }, [bodyId]);

  const geometry = useMemo(() => createPlanetGeometry(body.radius, visual.surface), [body.radius, visual.surface]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const isSelected = useUiStore((s) => s.selectedBodyId === bodyId);
  const isHovered = useUiStore((s) => s.hoveredBodyId === bodyId);
  // In station view the planet's marker would cut through the close-up shot.
  const stationView = useUiStore((s) => s.cameraFocus.kind === 'station');
  const outpost = useGameStore((s) => s.game.outposts[bodyId]);
  const colony = useGameStore((s) => s.game.colonies[bodyId]);
  const hasActiveOutpost = isOutpostActive(outpost);

  useFrame(() => {
    const time = getRenderSimTime();
    const position = getBodyPosition(bodyId, time);
    groupRef.current?.position.set(position.x, position.y, position.z);
    if (spinRef.current) spinRef.current.rotation.y = (time / body.rotationPeriod) * TWO_PI;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useUiStore.getState().selectBody(bodyId);
  };
  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    useUiStore.getState().setHoveredBody(bodyId);
    document.body.style.cursor = 'pointer';
  };
  const handleOut = () => {
    if (useUiStore.getState().hoveredBodyId === bodyId) useUiStore.getState().setHoveredBody(null);
    document.body.style.cursor = 'auto';
  };

  const hitRadius = Math.max(body.radius * 1.3, 2.6);

  return (
    <group ref={groupRef}>
      <group rotation={[0, 0, body.axialTilt]}>
        <mesh ref={spinRef} geometry={geometry}>
          {/* key forces a fresh material when the texture arrives — switching
              map/vertexColors on a live material needs needsUpdate=true to
              recompile the shader, which r3f does not do for us. */}
          <meshStandardMaterial
            key={texture ? 'textured' : 'procedural'}
            map={texture || undefined}
            vertexColors={!texture}
            flatShading={!texture}
            roughness={0.85}
            metalness={0.05}
            emissive={visual.emissive ?? '#000000'}
            emissiveIntensity={visual.emissiveIntensity ?? 0}
          />
        </mesh>

        {visual.ring && (
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[body.radius * visual.ring.inner, body.radius * visual.ring.outer, 48, 3]} />
            <meshStandardMaterial
              color={visual.ring.color}
              transparent
              opacity={visual.ring.opacity}
              side={DoubleSide}
              flatShading
              depthWrite={false}
            />
          </mesh>
        )}

        {visual.atmosphere && (
          <mesh scale={visual.atmosphere.scale}>
            <icosahedronGeometry args={[body.radius, 3]} />
            <meshBasicMaterial
              color={visual.atmosphere.color}
              transparent
              opacity={visual.atmosphere.opacity}
              side={BackSide}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {hasActiveOutpost && <OutpostRing planetRadius={body.radius} level={outpost.level} />}
      {colony && <ColonyRing planetRadius={body.radius} level={colony.level} />}

      {/* Generous invisible hit volume so small bodies are easy to click. */}
      <mesh onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut}>
        <sphereGeometry args={[hitRadius, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <SelectionMarker
        radius={body.radius}
        mode={stationView ? null : isSelected ? 'selected' : isHovered ? 'hovered' : null}
      />
      <SceneLabel
        text={bodyName(bodyId)}
        offsetY={body.radius * (visual.ring ? 1.9 : 1.75) + 0.6}
        color={visual.accent}
        highlighted={isSelected || isHovered}
      />
    </group>
  );
}
