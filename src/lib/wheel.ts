import type { Game } from "./types";
import type { AllowedWeight } from "./weight";

export type WheelSlot = { game: Game; weight: AllowedWeight };
export type Slice = { game: Game; slotIndex: number };

export const SLICE_COLORS = [
  "#FFB6C1", // berry
  "#B9F3DC", // mint
  "#C5B9FF", // lavender
  "#FFAA77", // tangerine
  "#FFF4D6", // cream
];

// Turn weighted slots into concrete wheel slices. Each 0.5 of weight becomes
// one slice (round(weight*2)), and we round-robin across slots so slices
// interleave (A,B,A,B,B,B) rather than clumping all of A then all of B.
export function expandSlots(slots: WheelSlot[]): Slice[] {
  const counts = slots.map((s) => Math.round(s.weight * 2));
  const total = counts.reduce((a, b) => a + b, 0);
  const out: Slice[] = [];
  while (out.length < total) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] > 0) {
        out.push({ game: slots[i].game, slotIndex: i });
        counts[i]--;
      }
    }
  }
  return out;
}

// The rotation that parks slice `winnerIndex` under the pointer at the top.
// Slices are drawn clockwise from 12 o'clock, so slice i's center sits at
// (i + 0.5) * sliceDeg; rotating the wheel by -that angle brings it to the top.
// Always moves forward from `current`, plus `turns` full spins for drama.
// `jitter` (degrees) offsets the stop within the slice so it doesn't look canned.
export function spinTarget(
  current: number,
  winnerIndex: number,
  sliceDeg: number,
  turns: number,
  jitter: number,
): number {
  const centerDeg = (winnerIndex + 0.5) * sliceDeg + jitter;
  const currentMod = ((current % 360) + 360) % 360;
  const targetMod = (((-centerDeg) % 360) + 360) % 360;
  let delta = targetMod - currentMod;
  if (delta <= 0) delta += 360;
  return current + 360 * turns + delta;
}

// SVG path for a pie slice; angles in degrees, 0 = 3 o'clock, clockwise.
export function arcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = (startDeg * Math.PI) / 180;
  const end = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}
