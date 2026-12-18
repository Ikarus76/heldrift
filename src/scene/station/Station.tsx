import { Suspense, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group, type Mesh } from 'three';
import { useGameStore } from '../../store/gameStore.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { SceneLabel } from '../bodies/SceneLabel.tsx';
import { ConstructionHologram } from './ConstructionHologram.tsx';
import { DockedModule } from './DockedModule.tsx';
import { ShieldBubble } from './ShieldBubble.tsx';
import { StationCore } from './StationCore.tsx';
import { StationKeyLight } from './StationKeyLight.tsx';
import { STATION_SPIN_RATE, getStationWorldPosition } from './stationLayout.ts';

/**
 * The player's orbital station. Every completed module from the game state is
 * rendered at its docking slot; queued modules appear as holograms.
 */
export function Station() {
  const homeBodyId = useGameStore((s) => s.game.homeBodyId);
  const modules = useGameStore((s) => s.game.modules);
  const queue = useGameStore((s) => s.game.constructionQueue);
  const showLabel = useUiStore((s) => s.cameraFocus.kind === 'station' || s.selectedBodyId === homeBodyId);

  const groupRef = useRef<Group>(null);
  const spinRef = useRef<Group>(null);
  const position = useMemo(() => new Vector3(), []);
  const shadowTick = useRef(0);
  const hasShield = modules.some((m) => m.type === 'shieldGenerator');

  useFrame((_, delta) => {
    const time = getRenderSimTime();
    groupRef.current?.position.copy(getStationWorldPosition(homeBodyId, time, position));
    if (spinRef.current) spinRef.current.rotation.y = time * STATION_SPIN_RATE;

    // Tag station meshes (incl. modules mounted later) for the key light's
    // shadow map — planets stay shadow-free by design. Traversing ~100 nodes
    // twice a second is far cheaper than shadow-acne triage.
    shadowTick.current += delta;
    if (shadowTick.current > 0.5) {
      shadowTick.current = 0;
      spinRef.current?.traverse((obj) => {
        const mesh = obj as Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useUiStore.getState().focusStation();
  };

  return (
    <group ref={groupRef}>
      <StationKeyLight homeBodyId={homeBodyId} />
      <group ref={spinRef} rotation-x={0.12}>
        {/* useGLTF suspends while the 3.4 MB GLB streams in — without this
            boundary the whole R3F tree unmounts (blank screen). */}
        <Suspense fallback={null}>
          <StationCore />
        </Suspense>
        {modules.map((module) => (
          <DockedModule key={module.id} module={module} />
        ))}
        {queue.map((job, index) => (
          <ConstructionHologram key={job.id} job={job} active={index === 0} />
        ))}
      </group>
      {hasShield && <ShieldBubble />}

      <mesh
        onClick={handleClick}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <sphereGeometry args={[1.3, 10, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {showLabel && <SceneLabel text={t('nav.station')} offsetY={1.45} color="#ffb547" highlighted />}
    </group>
  );
}
