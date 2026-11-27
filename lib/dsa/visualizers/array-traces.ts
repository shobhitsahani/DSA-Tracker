import { buildTrace, clampArray, type TraceStep, type VisualizerTrace } from "./types";

export interface ArrayPointerState {
  array: number[];
  pointers: Record<string, number | undefined>;
  highlighted: number[];
  secondary?: number[];
  windowRange?: [number, number] | null;
  bestRange?: [number, number] | null;
  prefixSums?: number[];
  hashEntries?: Array<{ key: number; value: number }>;
  kadane?: {
    currentSum: number;
    maxSum: number;
    decision: "init" | "extend" | "reset" | "done";
    currentStart: number;
    bestStart: number;
    bestEnd: number;
  };
}

export function generateArrayHashTrace(
  rawNums: number[],
  target: number,
): VisualizerTrace<ArrayPointerState> {
  const array = clampArray(rawNums);
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];
  const seen = new Map<number, number>();

  const snapshotMap = () =>
    Array.from(seen.entries()).map(([key, value]) => ({ key, value }));

  steps.push({
    operation: "INIT",
    caption: `Initialize empty hash map to find two indices summing to ${target}.`,
    state: {
      array,
      pointers: {},
      highlighted: [],
      hashEntries: [],
    },
    variables: [
      { name: "target", value: String(target) },
      { name: "mapSize", value: "0" },
    ],
  });

  if (array.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty array: no pair can sum to target.",
      state: { array, pointers: {}, highlighted: [], hashEntries: [] },
      variables: [{ name: "result", value: "none", changed: true }],
    });
    return buildTrace("array-hash", "Array & Hash Map (Two Sum)", { time: "O(n)", space: "O(n)" }, steps);
  }

  for (let i = 0; i < array.length; i++) {
    const val = array[i]!;
    const complement = target - val;
    const matchIdx = seen.get(complement);

    if (matchIdx !== undefined) {
      steps.push({
        operation: "MATCH",
        caption: `Found complement ${complement} at index ${matchIdx}! Pair (${matchIdx}, ${i}) sums to ${target}.`,
        state: {
          array,
          pointers: { i, match: matchIdx },
          highlighted: [matchIdx, i],
          hashEntries: snapshotMap(),
        },
        variables: [
          { name: "i", value: String(i), changed: true },
          { name: "nums[i]", value: String(val), changed: true },
          { name: "complement", value: String(complement), changed: true },
          { name: "result", value: `[${matchIdx}, ${i}]`, changed: true },
        ],
      });
      return buildTrace("array-hash", "Array & Hash Map (Two Sum)", { time: "O(n)", space: "O(n)" }, steps);
    }

    seen.set(val, i);
    steps.push({
      operation: "INSERT",
      caption: `Complement ${complement} not in map. Store ${val} -> index ${i}.`,
      state: {
        array,
        pointers: { i },
        highlighted: [i],
        hashEntries: snapshotMap(),
      },
      variables: [
        { name: "i", value: String(i), changed: true },
        { name: "nums[i]", value: String(val) },
        { name: "complement", value: String(complement) },
        { name: "mapSize", value: String(seen.size), changed: true },
      ],
    });
  }

  steps.push({
    operation: "DONE",
    caption: `Scanned all ${array.length} elements; no pair sums to ${target}.`,
    state: { array, pointers: {}, highlighted: [], hashEntries: snapshotMap() },
    variables: [{ name: "result", value: "none", changed: true }],
  });

  return buildTrace("array-hash", "Array & Hash Map (Two Sum)", { time: "O(n)", space: "O(n)" }, steps);
}

export function generateTwoPointersTrace(
  rawNums: number[],
  target: number,
): VisualizerTrace<ArrayPointerState> {
  const array = [...clampArray(rawNums)].sort((a, b) => a - b);
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];

  if (array.length < 2) {
    steps.push({
      operation: "DONE",
      caption: "Need at least 2 elements for converging two-pointer search.",
      state: { array, pointers: {}, highlighted: [] },
      variables: [{ name: "result", value: "none", changed: true }],
    });
    return buildTrace("two-pointers", "Two Pointers (Sorted Pair Sum)", { time: "O(n)", space: "O(1)" }, steps);
  }

  let l = 0;
  let r = array.length - 1;

  steps.push({
    operation: "INIT",
    caption: `Place L = 0 and R = ${r} on sorted array; target = ${target}.`,
    state: { array, pointers: { L: l, R: r }, highlighted: [l, r] },
    variables: [
      { name: "L", value: String(l) },
      { name: "R", value: String(r) },
      { name: "target", value: String(target) },
    ],
  });

  while (l < r) {
    const sum = array[l]! + array[r]!;
    if (sum === target) {
      steps.push({
        operation: "MATCH",
        caption: `${array[l]} + ${array[r]} = ${sum} == ${target}. Found pair (${l}, ${r})!`,
        state: { array, pointers: { L: l, R: r }, highlighted: [l, r], bestRange: [l, r] },
        variables: [
          { name: "L", value: String(l) },
          { name: "R", value: String(r) },
          { name: "sum", value: String(sum), changed: true },
          { name: "result", value: `[${l}, ${r}]`, changed: true },
        ],
      });
      return buildTrace("two-pointers", "Two Pointers (Sorted Pair Sum)", { time: "O(n)", space: "O(1)" }, steps);
    }

    if (sum < target) {
      steps.push({
        operation: "ADVANCE_L",
        caption: `${array[l]} + ${array[r]} = ${sum} < ${target}: increment L to ${l + 1}.`,
        state: { array, pointers: { L: l, R: r }, highlighted: [l] },
        variables: [
          { name: "L", value: `${l} -> ${l + 1}`, changed: true },
          { name: "R", value: String(r) },
          { name: "sum", value: String(sum), changed: true },
        ],
      });
      l++;
    } else {
      steps.push({
        operation: "RETREAT_R",
        caption: `${array[l]} + ${array[r]} = ${sum} > ${target}: decrement R to ${r - 1}.`,
        state: { array, pointers: { L: l, R: r }, highlighted: [r] },
        variables: [
          { name: "L", value: String(l) },
          { name: "R", value: `${r} -> ${r - 1}`, changed: true },
          { name: "sum", value: String(sum), changed: true },
        ],
      });
      r--;
    }
  }

  steps.push({
    operation: "DONE",
    caption: `Pointers met at index ${l}; no pair sums to ${target}.`,
    state: { array, pointers: { L: l, R: r }, highlighted: [] },
    variables: [{ name: "result", value: "none", changed: true }],
  });

  return buildTrace("two-pointers", "Two Pointers (Sorted Pair Sum)", { time: "O(n)", space: "O(1)" }, steps);
}

export function generateSlidingWindowTrace(
  rawNums: number[],
  rawK: number,
): VisualizerTrace<ArrayPointerState> {
  const array = clampArray(rawNums);
  const k = Math.max(1, Math.trunc(rawK));
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];

  if (array.length === 0 || k > array.length) {
    steps.push({
      operation: "DONE",
      caption:
        array.length === 0
          ? "Empty array: no window available."
          : `Window size k=${k} exceeds array length ${array.length}.`,
      state: { array, pointers: {}, highlighted: [], windowRange: null },
      variables: [
        { name: "k", value: String(k) },
        { name: "n", value: String(array.length) },
      ],
    });
    return buildTrace("sliding-window", "Sliding Window (Max Sum Subarray of Size k)", { time: "O(n)", space: "O(1)" }, steps);
  }

  let windowSum = 0;
  for (let i = 0; i < k; i++) {
    windowSum += array[i]!;
  }
  let maxSum = windowSum;
  let bestStart = 0;

  steps.push({
    operation: "INIT_WINDOW",
    caption: `Initial window [0..${k - 1}] sum = ${windowSum}; max_sum = ${maxSum}.`,
    state: {
      array,
      pointers: { L: 0, R: k - 1 },
      highlighted: Array.from({ length: k }, (_, idx) => idx),
      windowRange: [0, k - 1],
      bestRange: [0, k - 1],
    },
    variables: [
      { name: "windowSum", value: String(windowSum), changed: true },
      { name: "maxSum", value: String(maxSum), changed: true },
      { name: "bestRange", value: `[0, ${k - 1}]`, changed: true },
    ],
  });

  for (let r = k; r < array.length; r++) {
    const l = r - k + 1;
    const outgoing = array[r - k]!;
    const incoming = array[r]!;
    windowSum = windowSum - outgoing + incoming;
    const improved = windowSum > maxSum;
    if (improved) {
      maxSum = windowSum;
      bestStart = l;
    }

    steps.push({
      operation: improved ? "NEW_MAX" : "SLIDE",
      caption: `Slide [${l}..${r}]: -${outgoing} +${incoming} -> windowSum = ${windowSum}${improved ? ` (new max ${maxSum}!)` : ` (max remains ${maxSum})`}.`,
      state: {
        array,
        pointers: { L: l, R: r },
        highlighted: [r, r - k],
        windowRange: [l, r],
        bestRange: [bestStart, bestStart + k - 1],
      },
      variables: [
        { name: "L", value: String(l), changed: true },
        { name: "R", value: String(r), changed: true },
        { name: "windowSum", value: String(windowSum), changed: true },
        { name: "maxSum", value: String(maxSum), changed: improved },
      ],
    });
  }

  steps.push({
    operation: "DONE",
    caption: `Best window [${bestStart}..${bestStart + k - 1}] with maxSum = ${maxSum}.`,
    state: {
      array,
      pointers: { L: bestStart, R: bestStart + k - 1 },
      highlighted: Array.from({ length: k }, (_, idx) => bestStart + idx),
      windowRange: [bestStart, bestStart + k - 1],
      bestRange: [bestStart, bestStart + k - 1],
    },
    variables: [
      { name: "maxSum", value: String(maxSum) },
      { name: "bestRange", value: `[${bestStart}, ${bestStart + k - 1}]` },
    ],
  });

  return buildTrace("sliding-window", "Sliding Window (Max Sum Subarray of Size k)", { time: "O(n)", space: "O(1)" }, steps);
}

export function generatePrefixSumTrace(
  rawNums: number[],
  rawL: number,
  rawR: number,
): VisualizerTrace<ArrayPointerState> {
  const array = clampArray(rawNums);
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];

  if (array.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty array: prefix sum array is [0].",
      state: { array, pointers: {}, highlighted: [], prefixSums: [0] },
      variables: [{ name: "prefix", value: "[0]" }],
    });
    return buildTrace("prefix-sum", "Prefix Sum & Range Query", { time: "O(n) build, O(1) query", space: "O(n)" }, steps);
  }

  const prefix = new Array<number>(array.length + 1).fill(0);
  steps.push({
    operation: "INIT",
    caption: "Initialize prefix[0] = 0.",
    state: { array, pointers: {}, highlighted: [], prefixSums: [...prefix] },
    variables: [{ name: "prefix[0]", value: "0", changed: true }],
  });

  for (let i = 0; i < array.length; i++) {
    prefix[i + 1] = prefix[i]! + array[i]!;
    steps.push({
      operation: "ACCUMULATE",
      caption: `prefix[${i + 1}] = prefix[${i}] (${prefix[i]}) + nums[${i}] (${array[i]}) = ${prefix[i + 1]}.`,
      state: {
        array,
        pointers: { i },
        highlighted: [i],
        prefixSums: [...prefix],
      },
      variables: [
        { name: "i", value: String(i), changed: true },
        { name: `prefix[${i + 1}]`, value: String(prefix[i + 1]), changed: true },
      ],
    });
  }

  const l = Math.max(0, Math.min(array.length - 1, Math.trunc(rawL)));
  const r = Math.max(l, Math.min(array.length - 1, Math.trunc(rawR)));
  const rangeSum = prefix[r + 1]! - prefix[l]!;

  steps.push({
    operation: "QUERY",
    caption: `Range sum [${l}..${r}] = prefix[${r + 1}] (${prefix[r + 1]}) - prefix[${l}] (${prefix[l]}) = ${rangeSum}.`,
    state: {
      array,
      pointers: { L: l, R: r },
      highlighted: Array.from({ length: r - l + 1 }, (_, idx) => l + idx),
      windowRange: [l, r],
      prefixSums: [...prefix],
    },
    variables: [
      { name: "L", value: String(l) },
      { name: "R", value: String(r) },
      { name: "rangeSum", value: String(rangeSum), changed: true },
    ],
  });

  return buildTrace("prefix-sum", "Prefix Sum & Range Query", { time: "O(n) build, O(1) query", space: "O(n)" }, steps);
}

/**
 * Kadane's Algorithm: tracks current_sum, max_sum, reset vs extend decision,
 * best subarray bounds, and handles all-negative arrays cleanly.
 */
export function generateKadaneTrace(rawNums: number[]): VisualizerTrace<ArrayPointerState> {
  const array = clampArray(rawNums);
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];

  if (array.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty array: no subarray exists.",
      state: { array, pointers: {}, highlighted: [] },
      variables: [{ name: "max_sum", value: "N/A" }],
    });
    return buildTrace("kadane", "Kadane's Algorithm (Max Subarray)", { time: "O(n)", space: "O(1)" }, steps);
  }

  let currentSum = array[0]!;
  let maxSum = array[0]!;
  let currentStart = 0;
  let bestStart = 0;
  let bestEnd = 0;

  steps.push({
    operation: "INIT",
    caption: `Initialize at index 0: current_sum = ${currentSum}, max_sum = ${maxSum}, best = [0..0].`,
    state: {
      array,
      pointers: { i: 0, start: 0 },
      highlighted: [0],
      windowRange: [0, 0],
      bestRange: [0, 0],
      kadane: {
        currentSum,
        maxSum,
        decision: "init",
        currentStart,
        bestStart,
        bestEnd,
      },
    },
    variables: [
      { name: "i", value: "0", changed: true },
      { name: "current_sum", value: String(currentSum), changed: true },
      { name: "max_sum", value: String(maxSum), changed: true },
      { name: "decision", value: "init", changed: true },
      { name: "best_bounds", value: "[0, 0]", changed: true },
    ],
  });

  for (let i = 1; i < array.length; i++) {
    const val = array[i]!;
    const extended = currentSum + val;
    const shouldReset = val > extended;
    const decision: "extend" | "reset" = shouldReset ? "reset" : "extend";

    if (shouldReset) {
      currentSum = val;
      currentStart = i;
    } else {
      currentSum = extended;
    }

    const improvedMax = currentSum > maxSum;
    if (improvedMax) {
      maxSum = currentSum;
      bestStart = currentStart;
      bestEnd = i;
    }

    steps.push({
      operation: shouldReset ? "RESET" : "EXTEND",
      caption: shouldReset
        ? `i=${i} (${val}): RESET because ${val} > ${extended - val} + (${val}) = ${extended}. current_sum=${currentSum}, max_sum=${maxSum}.`
        : `i=${i} (${val}): EXTEND because ${extended} >= ${val}. current_sum=${currentSum}, max_sum=${maxSum}.`,
      state: {
        array,
        pointers: { i, start: currentStart },
        highlighted: [i],
        windowRange: [currentStart, i],
        bestRange: [bestStart, bestEnd],
        kadane: {
          currentSum,
          maxSum,
          decision,
          currentStart,
          bestStart,
          bestEnd,
        },
      },
      variables: [
        { name: "i", value: String(i), changed: true },
        { name: "nums[i]", value: String(val) },
        { name: "decision", value: decision, changed: true },
        { name: "current_sum", value: String(currentSum), changed: true },
        { name: "max_sum", value: String(maxSum), changed: improvedMax },
        { name: "best_bounds", value: `[${bestStart}, ${bestEnd}]`, changed: improvedMax },
      ],
    });
  }

  steps.push({
    operation: "DONE",
    caption: `Finished: max_sum = ${maxSum} on subarray [${bestStart}..${bestEnd}].`,
    state: {
      array,
      pointers: { start: bestStart, end: bestEnd },
      highlighted: Array.from({ length: bestEnd - bestStart + 1 }, (_, idx) => bestStart + idx),
      windowRange: [bestStart, bestEnd],
      bestRange: [bestStart, bestEnd],
      kadane: {
        currentSum,
        maxSum,
        decision: "done",
        currentStart,
        bestStart,
        bestEnd,
      },
    },
    variables: [
      { name: "max_sum", value: String(maxSum) },
      { name: "best_bounds", value: `[${bestStart}, ${bestEnd}]` },
    ],
  });

  return buildTrace("kadane", "Kadane's Algorithm (Max Subarray)", { time: "O(n)", space: "O(1)" }, steps);
}

export function generateBinarySearchTrace(
  rawNums: number[],
  target: number,
): VisualizerTrace<ArrayPointerState> {
  const array = [...clampArray(rawNums)].sort((a, b) => a - b);
  const steps: Array<Omit<TraceStep<ArrayPointerState>, "index">> = [];

  if (array.length === 0) {
    steps.push({
      operation: "DONE",
      caption: `Empty array: ${target} not found.`,
      state: { array, pointers: {}, highlighted: [] },
      variables: [{ name: "found", value: "-1", changed: true }],
    });
    return buildTrace("binary-search", "Binary Search", { time: "O(log n)", space: "O(1)" }, steps);
  }

  let lo = 0;
  let hi = array.length - 1;

  steps.push({
    operation: "INIT",
    caption: `Search for ${target} in sorted array with lo=${lo}, hi=${hi}.`,
    state: { array, pointers: { lo, hi }, highlighted: [], windowRange: [lo, hi] },
    variables: [
      { name: "lo", value: String(lo) },
      { name: "hi", value: String(hi) },
      { name: "target", value: String(target) },
    ],
  });

  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    const val = array[mid]!;

    if (val === target) {
      steps.push({
        operation: "FOUND",
        caption: `mid=${mid}: nums[${mid}] = ${val} == ${target}. Found at index ${mid}!`,
        state: {
          array,
          pointers: { lo, mid, hi },
          highlighted: [mid],
          bestRange: [mid, mid],
        },
        variables: [
          { name: "lo", value: String(lo) },
          { name: "mid", value: String(mid), changed: true },
          { name: "hi", value: String(hi) },
          { name: "found", value: String(mid), changed: true },
        ],
      });
      return buildTrace("binary-search", "Binary Search", { time: "O(log n)", space: "O(1)" }, steps);
    }

    if (val < target) {
      steps.push({
        operation: "GO_RIGHT",
        caption: `mid=${mid}: nums[${mid}] = ${val} < ${target}. Narrow to [${mid + 1}..${hi}].`,
        state: {
          array,
          pointers: { lo, mid, hi },
          highlighted: [mid],
          windowRange: [lo, hi],
        },
        variables: [
          { name: "mid", value: String(mid), changed: true },
          { name: "lo", value: `${lo} -> ${mid + 1}`, changed: true },
          { name: "hi", value: String(hi) },
        ],
      });
      lo = mid + 1;
    } else {
      steps.push({
        operation: "GO_LEFT",
        caption: `mid=${mid}: nums[${mid}] = ${val} > ${target}. Narrow to [${lo}..${mid - 1}].`,
        state: {
          array,
          pointers: { lo, mid, hi },
          highlighted: [mid],
          windowRange: [lo, hi],
        },
        variables: [
          { name: "mid", value: String(mid), changed: true },
          { name: "lo", value: String(lo) },
          { name: "hi", value: `${hi} -> ${mid - 1}`, changed: true },
        ],
      });
      hi = mid - 1;
    }
  }

  steps.push({
    operation: "NOT_FOUND",
    caption: `Search space exhausted (lo=${lo} > hi=${hi}); ${target} not in array.`,
    state: { array, pointers: {}, highlighted: [] },
    variables: [{ name: "found", value: "-1", changed: true }],
  });

  return buildTrace("binary-search", "Binary Search", { time: "O(log n)", space: "O(1)" }, steps);
}

export interface SortingIntervalsState {
  intervals: Array<[number, number]>;
  merged: Array<[number, number]>;
  activeIndex: number | null;
}

export function generateSortingIntervalsTrace(
  rawIntervals: Array<[number, number]>,
): VisualizerTrace<SortingIntervalsState> {
  const sorted = [...rawIntervals]
    .slice(0, 10)
    .map(([s, e]): [number, number] => (s <= e ? [s, e] : [e, s]))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const steps: Array<Omit<TraceStep<SortingIntervalsState>, "index">> = [];

  if (sorted.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "No intervals to merge.",
      state: { intervals: [], merged: [], activeIndex: null },
      variables: [{ name: "mergedCount", value: "0" }],
    });
    return buildTrace("sorting-intervals", "Sorting & Merge Intervals", { time: "O(n log n)", space: "O(n)" }, steps);
  }

  steps.push({
    operation: "SORT",
    caption: `Sort ${sorted.length} intervals by start time.`,
    state: { intervals: sorted, merged: [], activeIndex: null },
    variables: [{ name: "count", value: String(sorted.length) }],
  });

  const merged: Array<[number, number]> = [[sorted[0]![0], sorted[0]![1]]];
  steps.push({
    operation: "SEED",
    caption: `Seed merged list with first interval [${sorted[0]![0]}, ${sorted[0]![1]}].`,
    state: { intervals: sorted, merged: merged.map((x) => [...x] as [number, number]), activeIndex: 0 },
    variables: [{ name: "merged", value: `[${sorted[0]![0]},${sorted[0]![1]}]`, changed: true }],
  });

  for (let i = 1; i < sorted.length; i++) {
    const [s, e] = sorted[i]!;
    const last = merged[merged.length - 1]!;
    if (s <= last[1]) {
      const prevEnd = last[1];
      last[1] = Math.max(last[1], e);
      steps.push({
        operation: "MERGE",
        caption: `[${s}, ${e}] overlaps [${last[0]}, ${prevEnd}] -> extend end to ${last[1]}.`,
        state: {
          intervals: sorted,
          merged: merged.map((x) => [...x] as [number, number]),
          activeIndex: i,
        },
        variables: [
          { name: "current", value: `[${s}, ${e}]`, changed: true },
          { name: "mergedLast", value: `[${last[0]}, ${last[1]}]`, changed: true },
        ],
      });
    } else {
      merged.push([s, e]);
      steps.push({
        operation: "APPEND",
        caption: `[${s}, ${e}] is disjoint from [${last[0]}, ${last[1]}] -> append.`,
        state: {
          intervals: sorted,
          merged: merged.map((x) => [...x] as [number, number]),
          activeIndex: i,
        },
        variables: [
          { name: "current", value: `[${s}, ${e}]`, changed: true },
          { name: "mergedCount", value: String(merged.length), changed: true },
        ],
      });
    }
  }

  steps.push({
    operation: "DONE",
    caption: `Merged into ${merged.length} non-overlapping interval(s).`,
    state: {
      intervals: sorted,
      merged: merged.map((x) => [...x] as [number, number]),
      activeIndex: null,
    },
    variables: [{ name: "mergedCount", value: String(merged.length) }],
  });

  return buildTrace("sorting-intervals", "Sorting & Merge Intervals", { time: "O(n log n)", space: "O(n)" }, steps);
}
