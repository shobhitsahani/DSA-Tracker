import { describe, expect, it } from "vitest";

import { phaseBadgeVariant, phaseColorSlot, phaseColorVar } from "@/lib/phase-color";

describe("phase color mapping", () => {
  it("maps phases 0 through 18 cleanly into the 5-slot ramp", () => {
    expect(phaseColorSlot(0)).toBe(5);
    expect(phaseColorSlot(1)).toBe(1);
    expect(phaseColorSlot(5)).toBe(5);
    expect(phaseColorSlot(6)).toBe(1);
    expect(phaseColorSlot(18)).toBe(3);

    for (let order = 0; order <= 18; order++) {
      const slot = phaseColorSlot(order);
      expect(slot).toBeGreaterThanOrEqual(1);
      expect(slot).toBeLessThanOrEqual(5);
      expect(phaseColorVar(order)).toBe(`var(--phase-${slot})`);
      expect(phaseBadgeVariant(order)).toBe(`phase-${slot}`);
    }
  });
});
