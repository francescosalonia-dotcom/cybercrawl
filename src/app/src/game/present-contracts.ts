/** Adapter: the Tablinum board (campaign L2). Pure; offers come from the engine. */
import { contractOffers, type Catalog, type GameState } from '@aes/engine';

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
const DISTRICT: Record<string, string> = { subura: 'Subura', ostia: 'Ostia' };
const KIND: Record<string, string> = { raid: 'RAID', retrieval: 'RETRIEVAL', dataRun: 'DATA RUN', spectacle: 'SPECTACLE', culling: 'CULLING', boss: 'LUSTRUM TARGET' };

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
    };
  });
}
