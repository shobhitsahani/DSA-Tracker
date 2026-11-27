export type PhaseColorSlot = 1 | 2 | 3 | 4 | 5;
export type PhaseBadgeVariant = `phase-${PhaseColorSlot}`;

const PHASE_BADGE_VARIANTS: readonly PhaseBadgeVariant[] = [
  "phase-1",
  "phase-2",
  "phase-3",
  "phase-4",
  "phase-5",
];

/** Maps any phase order (0, 1..5, or >5) onto the 5-slot `--phase-1..5` ramp. */
export function phaseColorSlot(order: number): PhaseColorSlot {
  const normalized = (((Math.trunc(order) - 1) % 5) + 5) % 5;
  return (normalized + 1) as PhaseColorSlot;
}

/** Returns the CSS custom property reference for a phase order. */
export function phaseColorVar(order: number): string {
  return `var(--phase-${phaseColorSlot(order)})`;
}

/** Returns the Badge variant corresponding to a phase order. */
export function phaseBadgeVariant(order: number): PhaseBadgeVariant {
  return PHASE_BADGE_VARIANTS[phaseColorSlot(order) - 1] ?? "phase-1";
}
