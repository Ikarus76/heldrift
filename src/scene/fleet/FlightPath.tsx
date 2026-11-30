import { useEffect, useMemo, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Line as ThreeLine, LineDashedMaterial, type Color } from 'three';
import { getFleetPosition, type Fleet } from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';

const SEGMENTS = 40;

/**
 * Dashed preview of the remaining flight path. It is evaluated with future
 * sim times, so it bends towards where the target body *will* be on arrival.
 */
export function FlightPath({ fleetRef, color }: { fleetRef: RefObject<Fleet>; color: Color }) {
  const { line, geometry, material } = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3));
    const material = new LineDashedMaterial({
      dashSize: 0.9,
      gapSize: 0.7,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const line = new ThreeLine(geometry, material);
    line.frustumCulled = false;
    return { line, geometry, material };
  }, []);

  useEffect(() => {
    material.color.copy(color);
  }, [color, material]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const fleet = fleetRef.current;
    const now = Math.max(getRenderSimTime(), fleet.departureTime);
    const attribute = geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i <= SEGMENTS; i++) {
      const time = now + ((fleet.arrivalTime - now) * i) / SEGMENTS;
      const p = getFleetPosition(fleet, time);
      attribute.setXYZ(i, p.x, p.y, p.z);
    }
    attribute.needsUpdate = true;
    geometry.computeBoundingSphere();
    line.computeLineDistances();
  });

  return <primitive object={line} />;
}
