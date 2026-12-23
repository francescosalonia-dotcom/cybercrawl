/** Adapter: the Tablinum board (campaign L2). Pure; offers come from the engine. */
import { contractOffers, contractStanding, type Catalog, type GameState } from '@aes/engine';

export const PATRON: Record<string, { name: string; seal: string }> = {
  cornelia: { name: 'Gens Cornelia', seal: 'CO' },
  claudia: { name: 'Gens Claudia', seal: 'CL' },
  flavia: { name: 'Gens Flavia', seal: 'FL' },
  collegia: { name: 'The Collegia', seal: 'CG' },
  augurum: { name: 'The Augurum', seal: 'AU' },
  curia: { name: 'The Curia', seal: 'CU' },
  legio: { name: 'The Legio', seal: 'LG' },
  cults: { name: 'The Cults', seal: 'CT' },
  vigiles: { name: 'The Vigiles', seal: 'VG' },
};
const DISTRICT: Record<string, string> = { subura: 'Subura', ostia: 'Ostia', 'campo-marzio': 'Campo Marzio', colli: 'The Hills', tevere: 'The Tiber', catacombe: 'The Catacombs' };
const KIND: Record<string, string> = { raid: 'RAID', retrieval: 'RETRIEVAL', dataRun: 'DATA RUN', spectacle: 'SPECTACLE', culling: 'CULLING', boss: 'LUSTRUM TARGET', final: 'THE LAST MUNUS' };

export interface ContractVM {
  index: number;
  name: string;
  kind: string;
  patron: string;
  /** Art key of the patron's seal; the screen draws `seal` letters until the art exists. */
  sealKey: string;
  seal: string;
  district: string;
  pitch: string;
  denars: number;
  xp: number;
  risk: number;
  /** Honores M1: what winning it does to the house's standing. */
  standing: string;
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

/** "Cornelia +8 · Flavia −3": how a contract moves the house's standing (board and debrief). */
export function standingLine(changes: Array<{ faction: string; delta: number }>): string {
  return changes.map((c) => `${(PATRON[c.faction]?.name ?? c.faction).replace(/^(The|Gens) /, '')} ${signed(c.delta)}`).join(' · ');
}

export function buildContracts(cat: Catalog, g: GameState): ContractVM[] {
  return contractOffers(cat, g).map((o, index) => {
    const m = cat.munera[o.munusId]!;
    const p = PATRON[o.patron] ?? { name: o.patron, seal: o.patron.slice(0, 2).toUpperCase() };
    return {
      index,
      name: m.name.replace(/^[^·]*·\s*/, ''),
      kind: KIND[m.kind] ?? m.kind.toUpperCase(),
      patron: p.name,
      sealKey: `icon.patron.${o.patron}`,
      seal: p.seal,
      district: DISTRICT[o.district] ?? o.district,
      pitch: m.pitch ?? '',
      denars: o.denars,
      xp: o.xp,
      risk: o.risk,
      standing: m.kind === 'final' ? 'No extraction. Lose it, and the house ends in exile.' : standingLine(contractStanding(o.patron, 'success')),
    };
  });
}
