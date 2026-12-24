/**
 * How a blow looks and sounds (Phase 5): the family of a card comes from its first tag, the one of an
 * enemy from what it holds. Presentation only: no rule reads this table.
 */
export type Family = 'blade' | 'net' | 'med' | 'crowd' | 'forge' | 'shadow' | 'blunt' | 'shot' | 'plain';

const TAGS: Partial<Record<string, Family>> = { blade: 'blade', net: 'net', med: 'med', crowd: 'crowd', forge: 'forge', shadow: 'shadow' };

/** Cards without a tag lean on the hands that play them (Shield Bash is a shield, not a blade). */
const CLASSES: Partial<Record<string, Family>> = { gladiator: 'blunt', augur: 'net', medicus: 'med', mimus: 'crowd', faber: 'forge', speculator: 'shadow' };

export function cardFamily(tags: readonly string[] | undefined, classId?: string): Family {
  return TAGS[tags?.[0] ?? ''] ?? CLASSES[classId ?? ''] ?? 'plain';
}

/** By enemy id. Every enemy needs a row: tests/cues.test.ts fails otherwise. */
export const ENEMY_FAMILY: Record<string, Family> = {
  'subura-cutter': 'blade',
  'vigiles-enforcer': 'blunt',
  'garum-junkie': 'blunt',
  'spectacast-drone': 'shot',
  'subura-lookout': 'shadow',
  'vigiles-optio': 'blunt',
  'cohort-legionary': 'blade',
  'rogue-janus': 'net',
  'collegia-dockhand': 'blunt',
  'flavia-bestiarius': 'blade',
  'ostia-smuggler': 'shadow',
  'numinet-leech': 'net',
  'arena-barker': 'crowd',
  'collegia-foreman': 'blunt',
  'flavia-lanista': 'crowd',
  'brutus-kael': 'blade',
  'cohort-signifer': 'blunt',
  'ballista-crew': 'shot',
  'praetorian-guard': 'blade',
  'cornelian-marksman': 'shot',
  'curia-lictor': 'blade',
  'writ-server': 'shadow',
  'gilded-duellist': 'blade',
  'garden-hound': 'blade',
  'cohort-tribune': 'blade',
  'villa-steward': 'shadow',
  'prefect-lucan': 'blunt',
  'janus-warden': 'net',
  'drowned-daemon': 'net',
  'tiber-ferryman': 'blunt',
  'engram-shade': 'net',
  'acolyte-of-dis': 'med',
  'claudia-purifier': 'med',
  'grafted-thrall': 'blunt',
  'bone-broker': 'shadow',
  'claudia-vivisector': 'med',
  'hierophant-of-dis': 'net',
  'senator-ahala': 'shadow',
  'senator-ahala-archive': 'shadow',
  'emperor-galerian': 'blade',
  'numen-vettius': 'net',
};
