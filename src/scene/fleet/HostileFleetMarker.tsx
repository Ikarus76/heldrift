import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  Line as ThreeLine,
  LineDashedMaterial,
  MeshBasicMaterial,
  Vector3,
  type Group,
} from 'three';
import {
  clamp,
  countAllShips,
  getHostileFleetPosition,
  type HostileFleet,
  type ShipType,
} from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { t } from '../../i18n/index.ts';
import { GLOW } from '../colors.ts';
import { SceneLabel } from '../bodies/SceneLabel.tsx';
import { EngineTrail } from './EngineTrail.tsx';
import { ShipModel } from './ShipModel.tsx';

/*
 * NOTE: hostile fleets deliberately keep rendering through the same
 * ShipModel path, which now resolves the Tripo GLB models for
 * probe/freighter/corvette — no hostile-specific primitive overrides were
 * added. Decision: hostile visuals should stay visually identical to player
 * fleets (they are the same ship classes), and the GLB loader already has a
 * graceful primitive fallback, so diverging HostileFleetMarker would only
 * duplicate model code and risk visual drift.
 */

const MAX_VISIBLE_SHIPS = 5;
const SEGMENTS = 40;
const FORMATION: [number, number, number][] = [
  [0, 0, 0],
  [-0.6, 0, -0.6],
  [0.6, 0, -0.6],
  [-1.2, 0, -1.2],
  [1.2, 0, -1.2],
];
const DISPLAY_ORDER: ShipType[] = ['colonyShip', 'frigate', 'corvette', 'freighter', 'scout', 'probe'];

function formationShips(raid: HostileFleet): ShipType[] {
  const result: ShipType[] = [];
  for (const type of DISPLAY_ORDER) {
    for (let i = 0; i < raid.ships[type] && result.length < MAX_VISIBLE_SHIPS; i++) result.push(type);
  }
  return result;
}

function HostileFlightPath({ raidRef }: { raidRef: RefObject<HostileFleet> }) {
  const { line, geometry, material } = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3));
    const material = new LineDashedMaterial({
      color: GLOW.redSoft,
      dashSize: 0.9,
      gapSize: 0.65,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const line = new ThreeLine(geometry, material);
    line.frustumCulled = false;
    return { line, geometry, material };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const raid = raidRef.current;
    const now = Math.max(getRenderSimTime(), raid.departureTime);
    const attribute = geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i <= SEGMENTS; i++) {
      const time = now + ((raid.arrivalTime - now) * i) / SEGMENTS;
      const p = getHostileFleetPosition(raid, time);
      attribute.setXYZ(i, p.x, p.y, p.z);
    }
    attribute.needsUpdate = true;
    geometry.computeBoundingSphere();
    line.computeLineDistances();
  });

  return <primitive object={line} />;
}

/** Hostile raider squadron heading towards the player's home world. */
export function HostileFleetMarker({ raid }: { raid: HostileFleet }) {
  const raidRef = useRef(raid);
  useLayoutEffect(() => {
    raidRef.current = raid;
  }, [raid]);

  const groupRef = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const previous = useMemo(() => new Vector3(), []);
  const lookTarget = useMemo(() => new Vector3(), []);

  const engineMaterial = useMemo(() => new MeshBasicMaterial({ color: GLOW.red, toneMapped: false }), []);
  useEffect(() => () => engineMaterial.dispose(), [engineMaterial]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const current = raidRef.current;
    const time = Math.min(getRenderSimTime(), current.arrivalTime);
    const p = getHostileFleetPosition(current, time);
    const q = getHostileFleetPosition(current, Math.max(current.departureTime, time - 0.15));
    group.position.set(p.x, p.y, p.z);
    previous.set(q.x, q.y, q.z);
    if (previous.distanceToSquared(group.position) > 1e-10) {
      lookTarget.copy(group.position).sub(previous).add(group.position);
      group.lookAt(lookTarget);
    }
    group.scale.setScalar(clamp(camera.position.distanceTo(group.position) * 0.012, 0.4, 2.6));
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    useUiStore.getState().focusHostileFleet(raid.id);
  };

  const ships = formationShips(raid);
  const count = countAllShips(raid.ships);

  return (
    <>
      <group ref={groupRef}>
        {ships.map((type, index) => (
          <group key={index} position={FORMATION[index]}>
            <ShipModel type={type} engineMaterial={engineMaterial} />
          </group>
        ))}
        <mesh onClick={handleClick}>
          <sphereGeometry args={[1.5, 8, 6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <SceneLabel text={`⚠ ${count}× ${t('raid.label')}`} offsetY={1.4} color="#ff5470" highlighted />
      </group>
      <EngineTrail targetRef={groupRef} color={GLOW.red} />
      <HostileFlightPath raidRef={raidRef} />
    </>
  );
}
