import { useMemo, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MathUtils, Vector3 } from 'three';
import { getRenderSimTime } from '../store/simClock.ts';
import { useUiStore } from '../store/uiStore.ts';
import { getFocusDistance, resolveFocusTarget } from './focusTargets.ts';

const TARGET_FOLLOW_RATE = 10;
const TARGET_TRANSITION_RATE = 3.2;
const ZOOM_TRANSITION_RATE = 2.4;

/**
 * OrbitControls plus smooth focus transitions. The orbit target follows the
 * focused object every frame and the camera is translated by the same delta,
 * so the user's chosen viewing angle is preserved while tracking moving planets.
 */
export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  const transition = useRef({ version: -1, active: false, distance: 200 });
  const desired = useMemo(() => new Vector3(), []);
  const previous = useMemo(() => new Vector3(), []);
  const offset = useMemo(() => new Vector3(), []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const { cameraFocus, focusVersion } = useUiStore.getState();
    const state = transition.current;

    if (focusVersion !== state.version) {
      state.version = focusVersion;
      state.active = true;
      state.distance = getFocusDistance(cameraFocus);
    }

    if (!resolveFocusTarget(cameraFocus, getRenderSimTime(), desired)) return;

    // Move the orbit target and drag the camera along by the same delta.
    previous.copy(controls.target);
    const rate = state.active ? TARGET_TRANSITION_RATE : TARGET_FOLLOW_RATE;
    controls.target.lerp(desired, 1 - Math.exp(-delta * rate));
    camera.position.add(offset.subVectors(controls.target, previous));

    if (state.active) {
      offset.subVectors(camera.position, controls.target);
      const current = offset.length();
      const next = MathUtils.lerp(current, state.distance, 1 - Math.exp(-delta * ZOOM_TRANSITION_RATE));
      offset.setLength(next);
      camera.position.copy(controls.target).add(offset);
      const settled =
        Math.abs(next - state.distance) < state.distance * 0.01 && controls.target.distanceTo(desired) < 0.05;
      if (settled) state.active = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.5}
      zoomSpeed={0.9}
      panSpeed={0.6}
      minDistance={1.5}
      maxDistance={480}
      onStart={() => {
        // User input cancels an automatic zoom (target tracking continues).
        transition.current.active = false;
      }}
    />
  );
}
