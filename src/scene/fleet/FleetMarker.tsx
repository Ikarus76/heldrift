import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { MeshBasicMaterial, Vector3, type Group } from 'three';
import {
  clamp,
  getFleetPosition,
  totalShips,
  type Fleet,
  type ShipType,
} from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { bodyName } from '../../i18n/names.ts';
import { GLOW } from '../colors.ts';
import { SceneLabel } from '../bodies/SceneLabel.tsx';
import { EngineTrail } from './EngineTrail.tsx';
import { FlightPath } from './FlightPath.tsx';
import { ShipModel } from './ShipModel.tsx';

const MAX_VISIBLE_SHIPS = 5;
const FORMATION: [number, number, number][] = [
  [0, 0, 0],
  [-0.6, 0, -0.6],
  [0.6, 0, -0.6],
  [-1.2, 0, -1.2],
  [1.2, 0, -1.2],
];
const DISPLAY_ORDER: ShipType[] = ['colonyShip', 'frigate', 'corvette', 'freighter', 'scout', 'probe'];

function formationShips(fleet: Fleet): ShipType[] {
  const result: ShipType[] = [];
  for (const type of DISPLAY_ORDER) {
    for (let i = 0; i < fleet.ships[type] && result.length < MAX_VISIBLE_SHIPS; i++) result.push(type);
  }
  return result;
}

/** A fleet in flight: ship formation, engine trail and predicted path. */
export function FleetMarker({ fleet }: { fleet: Fleet }) {
  const fleetRef = useRef(fleet);
  useLayoutEffect(() => {
    fleetRef.current = fleet;
  }, [fleet]);

  const groupRef = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const previous = useMemo(() => new Vector3(), []);
  const lookTarget = useMemo(() => new Vector3(), []);

  const outbound = fleet.phase === 'outbound';
  const isConvoy = Boolean(fleet.routeId);
  const isTracked = useUiStore((s) => s.cameraFocus.kind === 'fleet' && s.cameraFocus.fleetId === fleet.id);
  const glow = isConvoy ? (outbound ? GLOW.green : GLOW.amber) : outbound ? GLOW.cyan : GLOW.amber;
  const pathGlow = isConvoy
    ? outbound
      ? GLOW.greenSoft
      : GLOW.amberSoft
    : outbound
      ? GLOW.cyanSoft
      : GLOW.amberSoft;
  const engineMaterial = useMemo(() => new MeshBasicMaterial({ color: glow, toneMapped: false }), [glow]);
  useEffect(() => () => engineMaterial.dispose(), [engineMaterial]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const current = fleetRef.current;
    const time = Math.min(getRenderSimTime(), current.arrivalTime);
    const p = getFleetPosition(current, time);
    const q = getFleetPosition(current, Math.max(current.departureTime, time - 0.15));
    group.position.set(p.x, p.y, p.z);
    previous.set(q.x, q.y, q.z);
    if (previous.distanceToSquared(group.position) > 1e-10) {
      lookTarget.copy(group.position).sub(previous).add(group.position);
      group.lookAt(lookTarget);
    }
    // Keep fleets readable from the system overview.
    group.scale.setScalar(clamp(camera.position.distanceTo(group.position) * 0.012, 0.35, 2.5));
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useUiStore.getState().focusFleet(fleet.id);
  };

  const ships = formationShips(fleet);
  const count = totalShips(fleet.ships);
  const label = `${count}× ${outbound ? '→' : '←'} ${bodyName(outbound ? fleet.targetBodyId : fleet.homeBodyId)}`;

  return (
    <>
      <group ref={groupRef}>
        {ships.map((type, index) => (
          <group key={index} position={FORMATION[index]}>
            <ShipModel type={type} engineMaterial={engineMaterial} />
          </group>
        ))}
        <mesh onClick={handleClick}>
          <sphereGeometry args={[1.4, 8, 6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {isTracked && (
          <SceneLabel
            text={label}
            offsetY={1.3}
            color={isConvoy && outbound ? '#5dffa8' : outbound ? '#3ee8ff' : '#ffb547'}
            highlighted
          />
        )}
      </group>
      <EngineTrail targetRef={groupRef} color={glow} />
      <FlightPath fleetRef={fleetRef} color={pathGlow} />
    </>
  );
}
