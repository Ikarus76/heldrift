import { useGameStore } from '../../store/gameStore.ts';
import { FleetMarker } from './FleetMarker.tsx';

/** Renders every fleet currently in flight. */
export function FleetLayer() {
  const fleets = useGameStore((s) => s.game.fleets);
  return (
    <>
      {fleets.map((fleet) => (
        <FleetMarker key={fleet.id} fleet={fleet} />
      ))}
    </>
  );
}
