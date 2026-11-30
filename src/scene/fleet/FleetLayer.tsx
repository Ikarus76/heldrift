import { useGameStore } from '../../store/gameStore.ts';
import { FleetMarker } from './FleetMarker.tsx';
import { HostileFleetMarker } from './HostileFleetMarker.tsx';

/** Renders every player and hostile fleet currently in flight. */
export function FleetLayer() {
  const fleets = useGameStore((s) => s.game.fleets);
  const hostileFleets = useGameStore((s) => s.game.hostileFleets);
  return (
    <>
      {fleets.map((fleet) => (
        <FleetMarker key={fleet.id} fleet={fleet} />
      ))}
      {hostileFleets.map((raid) => (
        <HostileFleetMarker key={raid.id} raid={raid} />
      ))}
    </>
  );
}
