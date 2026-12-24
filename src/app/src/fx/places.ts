/**
 * What moves and what is heard in each place of the fights (Phase 5, E4). Data only, in stage pixels
 * (1920 × 616, the art covering it from the bottom). weather.ts draws it, audio/ambience.ts plays it.
 */

/** Ambient loops, made by tools/audio/ambience.ts. */
export type Bed = 'rain' | 'downpour' | 'wind' | 'river' | 'machines' | 'crowd' | 'fire' | 'drips' | 'hall' | 'net' | 'market';
/** x, y, width, height. */
export type Box = readonly [number, number, number, number];
export type Tint = 'sulfur' | 'amber' | 'pale';

export interface Rain {
  /** Drops far away, that end where the floor begins, and near ones, that land on it. */
  far: number;
  near: number;
  /** Sideways pixels for every pixel down. */
  slant?: number;
  /** Where it can fall, as [from, to]: under a roof only the openings. */
  open?: ReadonlyArray<readonly [number, number]>;
  /** Far drops in ink, for places with a bright sky. */
  ink?: boolean;
  /** It falls the wrong way. Only at the bottom of the Numinet. */
  up?: boolean;
}

export interface Place {
  /** Where the floor begins. */
  floor: number;
  rain?: Rain;
  /** Rings on wet ground, at any moment. */
  rings?: number;
  /** Banks of fog that slide: centre x, y, width, strength 0–1. */
  mist?: ReadonlyArray<readonly [number, number, number, number]>;
  /** Vents: x, y, strength 0–1. */
  steam?: ReadonlyArray<readonly [number, number, number]>;
  /** Electric light that sometimes fails: x, y, radius. */
  lamps?: ReadonlyArray<readonly [number, number, number]>;
  /** Fire: x, y, radius. */
  flames?: { tint: Tint; at: ReadonlyArray<readonly [number, number, number]> };
  /** Light on the wet floor: centre x, from y, to y, width. */
  glints?: { tint: Tint; at: ReadonlyArray<readonly [number, number, number, number]> };
  /** Racks and windows whose lights change. */
  racks?: { tint: Tint; at: readonly Box[] };
  /** Specks in the air. Embers rise, ash falls, dust hangs. */
  embers?: number;
  ash?: number;
  dust?: number;
  /** Loops and their level. */
  sound: Partial<Record<Bed, number>>;
}

export const PLACES: Record<string, Place> = {
  'bg.subura-causeway': {
    floor: 392,
    rain: { far: 150, near: 46, slant: -0.1, ink: true },
    rings: 26,
    mist: [[560, 340, 900, 0.5], [1240, 330, 1100, 0.6], [1700, 370, 700, 0.4]],
    steam: [[392, 380, 0.7], [690, 384, 0.5]],
    lamps: [[176, 198, 90], [494, 244, 80], [650, 270, 70]],
    racks: { tint: 'sulfur', at: [[156, 20, 110, 160], [462, 40, 96, 190], [590, 60, 56, 190], [1738, 130, 60, 150]] },
    glints: { tint: 'sulfur', at: [[92, 470, 610, 34], [420, 410, 610, 34], [1232, 550, 610, 24], [1804, 420, 610, 26]] },
    sound: { downpour: 0.85, river: 0.35, machines: 0.4 },
  },
  'bg.subura-market': {
    floor: 380,
    rain: { far: 120, near: 34, slant: -0.08, open: [[960, 1640]] },
    rings: 12,
    mist: [[1260, 340, 760, 0.4]],
    steam: [[540, 326, 0.6], [1716, 326, 0.6], [720, 492, 1], [1540, 492, 0.9]],
    lamps: [[178, 206, 90], [400, 256, 80], [640, 266, 80], [900, 306, 60], [1720, 296, 70], [950, 132, 60], [1654, 136, 60]],
    glints: { tint: 'sulfur', at: [[430, 440, 510, 26], [724, 420, 470, 18], [118, 490, 590, 26], [1816, 440, 540, 20]] },
    sound: { rain: 0.7, market: 0.9, machines: 0.25 },
  },
  'bg.ostia-docks': {
    floor: 392,
    rain: { far: 190, near: 62, slant: -0.24 },
    rings: 24,
    mist: [[1150, 360, 1000, 0.5], [500, 390, 700, 0.25]],
    glints: { tint: 'sulfur', at: [[164, 425, 560, 60]] },
    sound: { downpour: 0.8, river: 0.6, wind: 0.6, machines: 0.3 },
  },
  'bg.ludus-arena': {
    floor: 404,
    rain: { far: 70, near: 22, slant: -0.05 },
    rings: 10,
    mist: [[1000, 420, 1300, 0.2]],
    lamps: [[196, 222, 130]],
    glints: { tint: 'sulfur', at: [[196, 430, 545, 40]] },
    dust: 46,
    sound: { rain: 0.45, crowd: 1, wind: 0.2 },
  },
  'bg.campo-marzio': {
    floor: 366,
    rain: { far: 150, near: 50, slant: -0.14 },
    rings: 20,
    mist: [[1190, 345, 800, 0.4]],
    steam: [[1500, 352, 0.6], [1690, 352, 0.6]],
    lamps: [[1040, 194, 60], [1330, 194, 60]],
    racks: { tint: 'sulfur', at: [[1106, 110, 26, 220], [1246, 110, 30, 220]] },
    glints: { tint: 'sulfur', at: [[200, 390, 605, 60], [1044, 400, 470, 16]] },
    sound: { downpour: 0.7, wind: 0.45, machines: 0.5 },
  },
  'bg.colli': {
    floor: 356,
    rain: { far: 150, near: 44, slant: -0.16 },
    rings: 20,
    mist: [[1100, 250, 700, 0.3]],
    lamps: [[610, 118, 110], [1304, 118, 100], [770, 230, 60], [1176, 230, 60]],
    racks: { tint: 'sulfur', at: [[900, 190, 480, 110]] },
    glints: { tint: 'sulfur', at: [[142, 380, 600, 50], [258, 370, 540, 22], [606, 370, 580, 24]] },
    sound: { rain: 0.8, wind: 0.8 },
  },
  'bg.prefecture': {
    floor: 390,
    rain: { far: 110, near: 26, slant: 0, open: [[820, 1520]] },
    rings: 14,
    mist: [[1180, 370, 900, 0.35]],
    lamps: [[326, 162, 160]],
    racks: { tint: 'sulfur', at: [[930, 90, 480, 150]] },
    glints: { tint: 'sulfur', at: [[230, 420, 590, 44], [334, 420, 540, 24]] },
    dust: 16,
    sound: { rain: 0.5, hall: 0.8, machines: 0.5 },
  },
  'bg.tevere': {
    floor: 400,
    rain: { far: 170, near: 48, slant: -0.18 },
    rings: 20,
    mist: [[1240, 300, 900, 0.4]],
    lamps: [[1350, 268, 60]],
    racks: { tint: 'sulfur', at: [[640, 268, 200, 44], [990, 284, 110, 24], [1610, 190, 200, 70], [96, 110, 80, 170]] },
    glints: { tint: 'sulfur', at: [[1350, 312, 480, 30], [180, 380, 440, 18], [1600, 370, 450, 18]] },
    sound: { rain: 0.6, river: 1, wind: 0.35, machines: 0.4 },
  },
  'bg.catacombe': {
    floor: 384,
    rings: 6,
    mist: [[1160, 350, 700, 0.4]],
    flames: { tint: 'amber', at: [[84, 332, 90], [322, 342, 80], [596, 354, 60], [724, 356, 50], [1672, 356, 60], [1860, 338, 80]] },
    racks: { tint: 'amber', at: [[116, 120, 170, 170], [430, 170, 72, 160], [616, 190, 50, 130], [1720, 130, 90, 180]] },
    glints: { tint: 'sulfur', at: [[160, 440, 610, 50]] },
    dust: 40,
    sound: { drips: 1, hall: 0.7, net: 0.25 },
  },
  'bg.senate': {
    floor: 392,
    rain: { far: 70, near: 0, slant: -0.1, open: [[440, 660], [1270, 1440]] },
    rings: 22,
    lamps: [[980, 14, 200]],
    glints: { tint: 'sulfur', at: [[978, 350, 580, 60]] },
    dust: 26,
    sound: { rain: 0.45, hall: 1, drips: 0.4 },
  },
  'bg.archive': {
    floor: 392,
    rain: { far: 110, near: 24, slant: -0.06, open: [[820, 1460]] },
    rings: 14,
    flames: { tint: 'pale', at: [[480, 40, 170], [610, 76, 140], [720, 100, 130], [850, 116, 90], [1400, 140, 110], [1490, 92, 150], [1600, 36, 170]] },
    glints: { tint: 'pale', at: [[240, 410, 580, 50], [664, 410, 560, 44], [1420, 410, 540, 40], [1790, 410, 560, 50]] },
    embers: 54,
    ash: 60,
    sound: { fire: 1, rain: 0.4, hall: 0.35 },
  },
  'bg.palatine': {
    floor: 360,
    rain: { far: 130, near: 34, slant: -0.2, open: [[40, 900]] },
    rings: 18,
    mist: [[520, 300, 800, 0.3]],
    steam: [[1636, 120, 0.8]],
    flames: { tint: 'sulfur', at: [[1632, 160, 170]] },
    racks: { tint: 'amber', at: [[200, 190, 620, 100]] },
    glints: { tint: 'sulfur', at: [[1630, 366, 500, 40]] },
    embers: 10,
    sound: { rain: 0.6, wind: 1, fire: 0.3 },
  },
  'bg.deep-net': {
    floor: 356,
    rain: { far: 120, near: 0, slant: 0, up: true, open: [[60, 390], [1000, 1200], [1590, 1880]] },
    rings: 22,
    mist: [[1100, 350, 1400, 0.3]],
    lamps: [[1424, 84, 130]],
    flames: { tint: 'amber', at: [[222, 516, 70], [526, 470, 46], [748, 542, 54], [486, 576, 54], [942, 570, 50], [1020, 502, 44], [1170, 568, 52], [1246, 480, 40], [1396, 450, 40], [1704, 510, 54], [1848, 552, 44], [1110, 418, 28], [240, 426, 28]] },
    glints: { tint: 'sulfur', at: [[1458, 370, 590, 36]] },
    dust: 24,
    sound: { net: 1, drips: 0.5, river: 0.2 },
  },
};

/** The loops of a place and their level right now. The stands of the Ludus follow the Clamor. */
export function ambienceFor(background: string | undefined, clamor = 0): Partial<Record<Bed, number>> {
  const sound = PLACES[background ?? '']?.sound ?? {};
  return sound.crowd ? { ...sound, crowd: sound.crowd * (0.45 + 0.55 * Math.min(1, clamor / 20)) } : sound;
}
