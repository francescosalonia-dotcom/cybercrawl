/** Width of the dock's middle column (1920 − padding − side panels − gaps). */
export const HAND_WIDTH = 1000;
export const CARD_W = 224;
export const CARD_GAP = 22;

/**
 * Up to 4 cards sit side by side. Beyond that the hand fans out and overlaps to
 * stay inside its column; the card under the pointer (or selected) rises on top.
 */
export function fanLayout(n: number, width = HAND_WIDTH): { fanned: boolean; step: number } {
  const natural = n * CARD_W + Math.max(0, n - 1) * CARD_GAP;
  if (n <= 1 || natural <= width) return { fanned: false, step: CARD_W + CARD_GAP };
  return { fanned: true, step: (width - CARD_W) / (n - 1) };
}
