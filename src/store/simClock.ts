import { useGameStore } from './gameStore.ts';

/** Max extrapolation beyond the last tick (guards against stalled tabs). */
const MAX_EXTRAPOLATION_SECONDS = 0.5;

/**
 * Smooth simulation time for rendering. The store ticks at 4 Hz; the scene
 * renders at display rate, so we extrapolate from the last tick.
 */
export function getRenderSimTime(): number {
  const { game, lastTickWall, timeScale } = useGameStore.getState();
  const elapsed = Math.min(Math.max(0, (performance.now() - lastTickWall) / 1000), MAX_EXTRAPOLATION_SECONDS);
  return game.simTime + elapsed * timeScale;
}
