import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import { useGameStore } from '../../store/gameStore.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { SceneLabel } from '../bodies/SceneLabel.tsx';
import { ConstructionHologram } from './ConstructionHologram.tsx';
import { DockedModule } from './DockedModule.tsx';
import { ShieldBubble } from './ShieldBubble.tsx';
import { StationCore } from './StationCore.tsx';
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
  const hasShield = modules.some((m) => m.type === 'shieldGenerator');

  useFrame(() => {
    const time = getRenderSimTime();
    groupRef.current?.position.copy(getStationWorldPosition(homeBodyId, time, position));
    if (spinRef.current) spinRef.current.rotation.y = time * STATION_SPIN_RATE;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useUiStore.getState().focusStation();
  };

  return (
    <group ref={groupRef}>
      <group ref={spinRef} rotation-x={0.12}>
        <StationCore />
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
