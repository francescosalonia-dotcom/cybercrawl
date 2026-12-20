/**
 * Afflictions and virtues (GDD §5.6). The ids are rule-level identifiers the
 * engine interprets; names and texts live in content.
 */
export const AFFLICTIONS = ['paranoid', 'reckless', 'fatalist', 'rattled', 'bloodthirsty', 'abusive'] as const;
export const VIRTUES = ['surge', 'focused', 'stoic', 'inspiring', 'lucid', 'iron'] as const;

export type AfflictionId = (typeof AFFLICTIONS)[number];
export type VirtueId = (typeof VIRTUES)[number];
