import { buildTrace, clampArray, type TraceStep, type VisualizerTrace } from "./types";

export interface LinkedListState {
  nodes: number[];
  pointers: Record<string, number | null>;
  reversedEdges: number[];
  highlighted: number[];
  cycleTarget: number | null;
}

export function generateLinkedListTrace(
  rawValues: number[],
  mode: "reverse" | "cycle-detect" = "reverse",
): VisualizerTrace<LinkedListState> {
  const nodes = clampArray(rawValues, 10);
  const steps: Array<Omit<TraceStep<LinkedListState>, "index">> = [];

  if (nodes.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty linked list (head = null).",
      state: { nodes: [], pointers: { head: null }, reversedEdges: [], highlighted: [], cycleTarget: null },
      variables: [{ name: "head", value: "null" }],
    });
    return buildTrace(
      "linked-list",
      mode === "reverse" ? "Linked List Reversal" : "Linked List Cycle Detection",
      { time: "O(n)", space: "O(1)" },
      steps,
    );
  }

  if (mode === "cycle-detect") {
    const cycleTarget = nodes.length >= 3 ? 1 : 0;
    let slow = 0;
    let fast = 0;

    steps.push({
      operation: "INIT",
      caption: `Initialize slow = 0, fast = 0 (tail links back to index ${cycleTarget}).`,
      state: {
        nodes,
        pointers: { slow, fast },
        reversedEdges: [],
        highlighted: [0],
        cycleTarget,
      },
      variables: [
        { name: "slow", value: "0" },
        { name: "fast", value: "0" },
      ],
    });

    const nextIdx = (idx: number) => (idx + 1 < nodes.length ? idx + 1 : cycleTarget);

    for (let step = 1; step <= nodes.length * 2; step++) {
      slow = nextIdx(slow);
      fast = nextIdx(nextIdx(fast));
      const met = slow === fast;
      steps.push({
        operation: met ? "CYCLE_FOUND" : "ADVANCE",
        caption: met
          ? `slow and fast met at index ${slow} (${nodes[slow]}): cycle confirmed!`
          : `Move slow -> ${slow}, fast -> ${fast}.`,
        state: {
          nodes,
          pointers: { slow, fast },
          reversedEdges: [],
          highlighted: [slow, fast],
          cycleTarget,
        },
        variables: [
          { name: "slow", value: String(slow), changed: true },
          { name: "fast", value: String(fast), changed: true },
          { name: "met", value: String(met), changed: met },
        ],
      });
      if (met) break;
    }

    return buildTrace("linked-list", "Linked List Cycle Detection (Floyd)", { time: "O(n)", space: "O(1)" }, steps);
  }

  let prev: number | null = null;
  let curr: number | null = 0;
  const reversedEdges: number[] = [];

  steps.push({
    operation: "INIT",
    caption: "Initialize prev = null, curr = 0 (head).",
    state: {
      nodes,
      pointers: { prev, curr, next: null },
      reversedEdges: [],
      highlighted: [0],
      cycleTarget: null,
    },
    variables: [
      { name: "prev", value: "null" },
      { name: "curr", value: "0" },
    ],
  });

  while (curr !== null && curr < nodes.length) {
    const next: number | null = curr + 1 < nodes.length ? curr + 1 : null;
    reversedEdges.push(curr);

    steps.push({
      operation: "REWIRE",
      caption: `Save next=${next ?? "null"}; point node[${curr}].next = ${prev ?? "null"}; advance prev=${curr}, curr=${next ?? "null"}.`,
      state: {
        nodes,
        pointers: { prev, curr, next },
        reversedEdges: [...reversedEdges],
        highlighted: [curr],
        cycleTarget: null,
      },
      variables: [
        { name: "prev", value: String(curr), changed: true },
        { name: "curr", value: next === null ? "null" : String(next), changed: true },
        { name: "next", value: next === null ? "null" : String(next), changed: true },
      ],
    });

    prev = curr;
    curr = next;
  }

  steps.push({
    operation: "DONE",
    caption: `Reversal complete! New head is index ${prev} (${nodes[prev!]}).`,
    state: {
      nodes,
      pointers: { head: prev },
      reversedEdges: [...reversedEdges],
      highlighted: prev !== null ? [prev] : [],
      cycleTarget: null,
    },
    variables: [{ name: "newHead", value: String(prev), changed: true }],
  });

  return buildTrace("linked-list", "Linked List Reversal", { time: "O(n)", space: "O(1)" }, steps);
}

export interface StackQueueState {
  input: number[];
  container: Array<{ index: number; value: number }>;
  result: number[];
  activeIndex: number | null;
  mode: "monotonic-stack" | "queue";
}

export function generateStackQueueTrace(
  rawValues: number[],
  mode: "monotonic-stack" | "queue" = "monotonic-stack",
): VisualizerTrace<StackQueueState> {
  const input = clampArray(rawValues, 10);
  const steps: Array<Omit<TraceStep<StackQueueState>, "index">> = [];

  if (mode === "queue") {
    const queue: Array<{ index: number; value: number }> = [];
    const processed: number[] = [];

    steps.push({
      operation: "INIT",
      caption: "Initialize empty FIFO queue.",
      state: { input, container: [], result: [], activeIndex: null, mode },
      variables: [{ name: "queueSize", value: "0" }],
    });

    for (let i = 0; i < input.length; i++) {
      const val = input[i]!;
      queue.push({ index: i, value: val });
      steps.push({
        operation: "ENQUEUE",
        caption: `Enqueue ${val} at back of queue.`,
        state: {
          input,
          container: [...queue],
          result: [...processed],
          activeIndex: i,
          mode,
        },
        variables: [
          { name: "enqueued", value: String(val), changed: true },
          { name: "queueSize", value: String(queue.length), changed: true },
        ],
      });

      if (queue.length >= 2 || i === input.length - 1) {
        const front = queue.shift()!;
        processed.push(front.value);
        steps.push({
          operation: "DEQUEUE",
          caption: `Dequeue ${front.value} from front of queue (FIFO).`,
          state: {
            input,
            container: [...queue],
            result: [...processed],
            activeIndex: front.index,
            mode,
          },
          variables: [
            { name: "dequeued", value: String(front.value), changed: true },
            { name: "queueSize", value: String(queue.length), changed: true },
          ],
        });
      }
    }

    while (queue.length > 0) {
      const front = queue.shift()!;
      processed.push(front.value);
      steps.push({
        operation: "DEQUEUE",
        caption: `Drain queue: dequeue ${front.value}.`,
        state: {
          input,
          container: [...queue],
          result: [...processed],
          activeIndex: front.index,
          mode,
        },
        variables: [
          { name: "dequeued", value: String(front.value), changed: true },
          { name: "queueSize", value: String(queue.length), changed: true },
        ],
      });
    }

    return buildTrace("monotonic-stack", "Queue FIFO Processing", { time: "O(n)", space: "O(n)" }, steps);
  }

  const stack: Array<{ index: number; value: number }> = [];
  const nge = new Array<number>(input.length).fill(-1);

  steps.push({
    operation: "INIT",
    caption: "Initialize empty monotonic decreasing stack for Next Greater Element.",
    state: { input, container: [], result: [...nge], activeIndex: null, mode },
    variables: [
      { name: "stackSize", value: "0" },
      { name: "n", value: String(input.length) },
    ],
  });

  for (let i = 0; i < input.length; i++) {
    const val = input[i]!;
    while (stack.length > 0 && stack[stack.length - 1]!.value < val) {
      const popped = stack.pop()!;
      nge[popped.index] = val;
      steps.push({
        operation: "POP_RESOLVE",
        caption: `${val} > stack top ${popped.value}: pop index ${popped.index}, NGE[${popped.index}] = ${val}.`,
        state: {
          input,
          container: [...stack],
          result: [...nge],
          activeIndex: i,
          mode,
        },
        variables: [
          { name: "i", value: String(i) },
          { name: "popped", value: `${popped.value}@${popped.index}`, changed: true },
          { name: `NGE[${popped.index}]`, value: String(val), changed: true },
        ],
      });
    }

    stack.push({ index: i, value: val });
    steps.push({
      operation: "PUSH",
      caption: `Push (${val}@${i}) onto monotonic stack.`,
      state: {
        input,
        container: [...stack],
        result: [...nge],
        activeIndex: i,
        mode,
      },
      variables: [
        { name: "i", value: String(i), changed: true },
        { name: "pushed", value: String(val), changed: true },
        { name: "stackSize", value: String(stack.length), changed: true },
      ],
    });
  }

  steps.push({
    operation: "DONE",
    caption: `Done! Next Greater Elements: [${nge.join(", ")}].`,
    state: {
      input,
      container: [...stack],
      result: [...nge],
      activeIndex: null,
      mode,
    },
    variables: [{ name: "result", value: `[${nge.join(", ")}]` }],
  });

  return buildTrace("monotonic-stack", "Monotonic Stack (Next Greater Element)", { time: "O(n)", space: "O(n)" }, steps);
}
