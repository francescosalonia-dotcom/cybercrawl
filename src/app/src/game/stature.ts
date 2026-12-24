/**
 * How big each character stands on the battlefield (DECISIONS C73).
 *
 * The art fills every canvas differently: a crouching Cutter and an upright Augur
 * both take ~95% of it, a raised baton pushes the Enforcer's head down. So sprites are
 * never scaled by canvas height, but by the character: `STATURE` says how many metres
 * the head is off the ground in the drawn pose, `HEAD_TOP` where that head is in the file.
 */

/** Unit art key → metres from the ground to the top of the head, in the pose of the sprite. */
export const STATURE: Record<string, number> = {
  // Crew
  'unit.augur': 1.8,
  'unit.gladiator': 1.74, // 1.95 standing, in a lunge
  'unit.medicus': 1.72,
  'unit.mimus': 1.58,
  'unit.faber': 1.74,
  'unit.speculator': 1.68,
  // Street
  'unit.cutter': 1.42, // 1.75 standing, deep crouch
  'unit.lookout': 1.36, // a teenager
  'unit.junkie': 1.62,
  'unit.leech': 1.5, // hunched under the server
  'unit.smuggler': 1.6,
  'unit.janus': 1.68,
  'unit.barker': 1.74,
  'unit.bestiarius': 1.76,
  // Heavies
  'unit.legionary': 1.88,
  'unit.dockhand': 1.92,
  'unit.enforcer': 1.96, // 2.05 standing, powered exoskeleton
  // Elites and bosses
  'unit.lanista': 1.94,
  'unit.optio': 2.1,
  'unit.foreman': 2.2,
  'unit.brutus': 2.25,
  // Lustrum II (Honores M4)
  'unit.signifer': 1.78,
  'unit.ballista': 1.6,
  'unit.praetorian': 1.98,
  'unit.marksman': 1.76,
  'unit.lictor': 1.86,
  'unit.writ-server': 1.7,
  'unit.duellist': 1.8,
  'unit.hound': 0.95,
  'unit.tribune': 2.05,
  'unit.steward': 2.05,
  'unit.lucan': 2.12,
  // Lustrum III (Honores M9)
  'unit.warden': 1.94,
  'unit.daemon': 1.7,
  'unit.ferryman': 1.9,
  'unit.shade': 1.74,
  'unit.acolyte': 1.68,
  'unit.purifier': 1.84,
  'unit.thrall': 2.0,
  'unit.broker': 1.64,
  'unit.vivisector': 2.08,
  'unit.hierophant': 2.15,
  // The endings (Honores M13–M15)
  'unit.senator': 2.14,
  'unit.emperor': 2.2,
  'unit.numen': 2.25,
  // Machines (height of the object itself)
  'unit.drone': 0.75,
  'unit.construct.drone': 0.75,
  'unit.construct.turret': 0.95,
  'unit.construct.mender': 0.75,
  'unit.construct.scarecrow': 1.3,
};
const DEFAULT_STATURE = 1.75;

/** Runtime sprite → top of the head (skull, hood or helmet; not crests, weapons or props), as a fraction of the canvas from its top. */
export const HEAD_TOP: Record<string, number> = {
  'augur.idle': 0.028,
  'gladiator.idle': 0.065,
  'medicus.idle': 0.085,
  'mimus.idle': 0.17,
  'faber.idle': 0.1,
  'speculator.idle': 0.085,
  'cutter.idle': 0.045,
  'lookout.idle': 0.2,
  'junkie.idle': 0.09,
  'leech.idle': 0.165,
  'smuggler.idle': 0.105,
  'janus.idle': 0.125,
  'barker.idle': 0.085,
  'bestiarius.idle': 0.135,
  'legionary.idle': 0.085,
  'dockhand.idle': 0.085,
  'enforcer.idle': 0.13,
  'lanista.idle': 0.04,
  'optio.idle': 0.12,
  'foreman.idle': 0.015,
  'brutus.idle': 0.04,
  // Faber constructs (machines: top of the object)
  'construct.drone': 0.28,
  'construct.turret': 0.145,
  'construct.mender': 0.144,
  'construct.scarecrow': 0.105,
  // Lustra II–III and the Spectacast drone (measured from the alpha, top of the figure in the central half)
  'drone.idle': 0.532,
  'signifer.idle': 0.089,
  'ballista.idle': 0.089,
  'praetorian.idle': 0.09,
  'marksman.idle': 0.09,
  'lictor.idle': 0.089,
  'writ-server.idle': 0.089,
  'duellist.idle': 0.089,
  'hound.idle': 0.523,
  'tribune.idle': 0.106,
  'steward.idle': 0.05,
  'lucan.idle': 0.019,
  'warden.idle': 0.09,
  'daemon.idle': 0.089,
  'ferryman.idle': 0.134,
  'shade.idle': 0.09,
  'acolyte.idle': 0.09,
  'purifier.idle': 0.09,
  'thrall.idle': 0.089,
  'broker.idle': 0.089,
  'vivisector.idle': 0.05,
  'hierophant.idle': 0.052,
  'senator.idle': 0.048,
  'emperor.idle': 0.041,
  'numen.idle': 0.03,
};
const DEFAULT_HEAD_TOP = 0.09;

/** Pixels per metre on the 1920×1080 stage: the same in every fight and for both sides. Brutus (2.25 m) just fits under the menu bar. */
export const PX_PER_METRE = 172;

/** Height of the head above the ground, in stage px. */
export function figureHeight(artKey: string): number {
  return Math.round((STATURE[artKey] ?? DEFAULT_STATURE) * PX_PER_METRE);
}

/** Height to give the whole canvas so that the drawn head lands at `figureHeight`. */
export function canvasHeight(artKey: string, runtimeKey: string | undefined, pivotY: number): number {
  const head = HEAD_TOP[runtimeKey ?? ''] ?? DEFAULT_HEAD_TOP;
  return Math.round(figureHeight(artKey) / (pivotY - head));
}
