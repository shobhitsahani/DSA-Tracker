import type { DSAVisualizerId } from "@/content/dsa/schema";

export interface ComplexityInfo {
  time: string;
  space: string;
  note?: string;
}

export interface TraceVariable {
  name: string;
  value: string;
  changed?: boolean;
}

export interface TraceStep<TState = Record<string, unknown>> {
  index: number;
  operation: string;
  caption: string;
  state: TState;
  variables: TraceVariable[];
}

export interface VisualizerTrace<TState = Record<string, unknown>> {
  id: string;
  title: string;
  complexity: ComplexityInfo;
  steps: TraceStep<TState>[];
}

export interface VisualizerMeta {
  id: DSAVisualizerId;
  title: string;
  subtitle: string;
  defaultComplexity: ComplexityInfo;
}

export function clampArray(values: number[], maxLen = 14): number[] {
  return values.slice(0, maxLen).map((v) => (Number.isFinite(v) ? Math.trunc(v) : 0));
}

export function buildTrace<TState>(
  id: string,
  title: string,
  complexity: ComplexityInfo,
  steps: Array<Omit<TraceStep<TState>, "index">>,
): VisualizerTrace<TState> {
  return {
    id,
    title,
    complexity,
    steps: steps.map((step, index) => ({
      ...step,
      index,
    })),
  };
}
