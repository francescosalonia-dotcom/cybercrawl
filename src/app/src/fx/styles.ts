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

export type BossId = 'brutus' | 'lucan' | 'ahala' | 'galerian' | 'vettius';

/**
 * Who has a signature (E6), by enemy id, and the moves that carry it: the ones that say who he is.
 * Every boss needs a row, and every move must be his: tests/cues.test.ts fails otherwise.
 */
export const BOSSES: Record<string, { id: BossId; moves: readonly string[] }> = {
  'brutus-kael': { id: 'brutus', moves: ['brutus.net-trident', 'brutus.call'] },
  'prefect-lucan': { id: 'lucan', moves: ['lucan.sentence', 'lucan.roll-call', 'lucan.guard'] },
  'senator-ahala': { id: 'ahala', moves: ['senator.filibuster', 'senator.veto', 'senator.lictors'] },
  'senator-ahala-archive': { id: 'ahala', moves: ['senator.filibuster', 'senator.veto'] },
  'emperor-galerian': { id: 'galerian', moves: ['emperor.edict', 'emperor.decimation', 'emperor.last-word'] },
  'numen-vettius': { id: 'vettius', moves: ['numen.voice', 'numen.names', 'numen.family'] },
};
