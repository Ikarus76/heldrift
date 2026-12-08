import type { TranslationTable } from './en.ts';
import { en } from './en.ts';

/**
 * German locale (Etappe 6B). Built as an overlay over the English table:
 * keys not overridden here fall back to English until the full translation
 * pass. The Etappe-6 espionage strings (dock tab, dispatch, shipyard, INTEL
 * panel) are fully localized — both audiences consume them together.
 */
export const de: TranslationTable = {
  ...en,

  // Persistent chrome
  'hud.hotkeys': 'Esc Übersicht · B Station · Y Werft · R Forschung · C Kolonien · F Flotten · I Intel',
  'dock.station': 'Station',
  'dock.shipyard': 'Werft',
  'dock.research': 'Forschung',
  'dock.colonies': 'Kolonien',
  'dock.fleets': 'Flotten',
  'dock.intel': 'Intel',

  // Mission & ship vocabulary (Etappe 6)
  'mission.spy.name': 'Spionage',
  'mission.spy.description': 'Erkundet feindliche oder fremde Stützpunkte und liefert ein gestuftes Intel-Dossier.',
  'ship.probe.name': 'Sonde',
  'ship.probe.description':
    'Günstige Aufklärungsdrohne mit starker Überwachungsphase. Kehrt nach jedem Spionageflug intakt zurück.',
  'stat.intel': 'Aufklärung',

  'shipyard.probeNote':
    'Wiederverwendbare Spionagesonde: kehrt nach jedem Flug intakt zurück (keine Verluste) und liefert ein Intel-Dossier, dessen Tiefe von Aufklärungsfeld gegen die Verteidigung des Ziels abhängt. Max. 20 pro Auftrag.',

  'fleet.intelScoreLabel': 'Intel-Score',
  'fleet.intelScore': '{score} % erwartet',
  'fleet.spyNote':
    'Warum spionieren: Deckt Verteidigungen und Lagerbestände feindlicher Welten auf — je höher der Intel-Score, desto tiefer der Bericht.',

  'event.fleetSpyReport': 'Spionagemeldung von {body}: {grade} · Intel-Score {score} %',

  // INTEL panel
  'intel.grade.contact': 'Nur Kontakt',
  'intel.grade.defenses': 'Verteidigung erkundet',
  'intel.grade.resources': 'Tiefenscan',
  'intel.spyTag': 'Spionagemeldung',
  'intel.scanTag': 'Vermessung',
  'intel.scan': 'Scanbericht',
  'intel.score': '{score} %',
  'intel.age': 'Alter {time}',
  'intel.count': '{count} Dossiers',
  'intel.empty': 'Noch keine Intel-Berichte — Sonden ausschicken oder Vermessung fliegen.',
  'intel.noFacts': 'Bei diesem Intel-Score wird nichts weiter preisgegeben.',
  'intel.stale': 'Datensatz möglicherweise veraltet',
  'intel.certainty.low': 'Geringe Sicherheit',
  'intel.certainty.medium': 'Mittlere Sicherheit',
  'intel.certainty.high': 'Hohe Sicherheit',
  'intel.fact.bodyKind': 'Himmelskörper-Klasse',
  'intel.fact.outpostTier': 'Stützpunkt-Stufe',
  'intel.fact.garrisonPresent': 'Garnison erkannt',
  'intel.fact.defenseBand': 'Verteidigungsrating',
  'intel.fact.fortShield': 'Festungsschild',
  'intel.fact.shipscout': 'Kundschafter gesichtet',
  'intel.fact.shipfreighter': 'Frachter gesichtet',
  'intel.fact.shipcorvette': 'Korvetten gesichtet',
  'intel.fact.shipfrigate': 'Fregatten gesichtet',
  'intel.fact.shipcolonyShip': 'Kolonie-Arken gesichtet',
  'intel.fact.shipprobe': 'Sonden gesichtet',
  'intel.fact.cacheAlloys': 'Cache · Legierungen',
  'intel.fact.cacheHelium3': 'Cache · Helium-3',
  'intel.fact.cacheQuantumCores': 'Cache · Quantenkernes',
  'intel.fact.cacheNavData': 'Cache · Navigationsdaten',
  'intel.fact.depotAlloys': 'Depot · Legierungen',
  'intel.fact.depotHelium3': 'Depot · Helium-3',
  'intel.fact.depotQuantumCores': 'Depot · Quantenkernes',
  'intel.fact.depotNavData': 'Depot · Navigationsdaten',
  'intel.fact.surveyProfile': 'Ressource · {value}',

  'error.probeRequired': 'Spionagemissionen benötigen mindestens 1× Sonde in der Flotte',
};
