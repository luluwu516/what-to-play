import { describe, it, expect } from "vitest";
import { expandSlots, spinTarget, type WheelSlot } from "./wheel";
import type { Game } from "./types";
import type { AllowedWeight } from "./weight";

const game = (id: number): Game => ({
  id,
  title: `Game ${id}`,
  image_url: null,
  min_players: null,
  max_players: null,
  playing_time: null,
  weight: null,
  status: "normal",
  new_dismissed: 0,
  created_at: new Date().toISOString(),
  is_new: false,
});

const slot = (id: number, weight: AllowedWeight): WheelSlot => ({
  game: game(id),
  weight,
});

describe("expandSlots", () => {
  it("returns no slices for no slots", () => {
    expect(expandSlots([])).toEqual([]);
  });

  it("turns each 0.5 of weight into one slice", () => {
    expect(expandSlots([slot(1, 0.5)])).toHaveLength(1);
    expect(expandSlots([slot(1, 1)])).toHaveLength(2);
    expect(expandSlots([slot(1, 3)])).toHaveLength(6);
  });

  it("interleaves slots round-robin instead of grouping them", () => {
    const slices = expandSlots([slot(1, 1), slot(2, 1)]);
    expect(slices.map((s) => s.slotIndex)).toEqual([0, 1, 0, 1]);
  });

  it("keeps interleaving when weights differ", () => {
    // slot 0 weight 1 (2 slices), slot 1 weight 2 (4 slices) => A,B,A,B,B,B
    const slices = expandSlots([slot(1, 1), slot(2, 2)]);
    expect(slices.map((s) => s.slotIndex)).toEqual([0, 1, 0, 1, 1, 1]);
  });

  it("maps each slice back to its originating game", () => {
    const slices = expandSlots([slot(42, 0.5)]);
    expect(slices[0].game.id).toBe(42);
    expect(slices[0].slotIndex).toBe(0);
  });
});

describe("spinTarget", () => {
  // Where the pointer (12 o'clock) lands on the unrotated wheel after rotating
  // by `angle`, in degrees clockwise from the top.
  const pointerAt = (angle: number) => (((-angle) % 360) + 360) % 360;

  it("stops with the winning slice under the pointer", () => {
    for (const sliceCount of [2, 3, 7, 36, 288]) {
      const sliceDeg = 360 / sliceCount;
      for (let winner = 0; winner < sliceCount; winner += Math.ceil(sliceCount / 5)) {
        for (const current of [0, 123.4, -50, 7200.5]) {
          for (const jitter of [0, sliceDeg * 0.3, -sliceDeg * 0.3]) {
            const next = spinTarget(current, winner, sliceDeg, 5, jitter);
            expect(Math.floor(pointerAt(next) / sliceDeg)).toBe(winner);
          }
        }
      }
    }
  });

  it("always spins forward by at least the requested turns", () => {
    for (const current of [0, 90, 359.9, 360, -720]) {
      const next = spinTarget(current, 0, 90, 5, 0);
      expect(next - current).toBeGreaterThan(360 * 5);
      expect(next - current).toBeLessThanOrEqual(360 * 6);
    }
  });
});
