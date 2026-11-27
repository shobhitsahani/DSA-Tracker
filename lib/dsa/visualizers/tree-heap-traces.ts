import { buildTrace, clampArray, type TraceStep, type VisualizerTrace } from "./types";

export interface TreeNodeView {
  id: number;
  value: number;
  left: number | null;
  right: number | null;
  depth: number;
  x: number;
}

export interface BinaryTreeState {
  nodes: TreeNodeView[];
  activeNodeId: number | null;
  visitedIds: number[];
  order: number[];
  traversal: "preorder" | "inorder" | "postorder" | "bfs";
}

function buildTreeFromLevelOrder(values: Array<number | null>): TreeNodeView[] {
  const valid = new Map<number, TreeNodeView>();
  if (values.length === 0 || values[0] === null || values[0] === undefined) return [];

  const queue: Array<{ idx: number; depth: number; x: number; spread: number }> = [
    { idx: 0, depth: 0, x: 50, spread: 24 },
  ];

  while (queue.length > 0) {
    const { idx, depth, x, spread } = queue.shift()!;
    const val = values[idx];
    if (val === null || val === undefined) continue;

    const leftIdx = 2 * idx + 1;
    const rightIdx = 2 * idx + 2;
    const hasLeft = leftIdx < values.length && values[leftIdx] !== null && values[leftIdx] !== undefined;
    const hasRight = rightIdx < values.length && values[rightIdx] !== null && values[rightIdx] !== undefined;

    valid.set(idx, {
      id: idx,
      value: val,
      left: hasLeft ? leftIdx : null,
      right: hasRight ? rightIdx : null,
      depth,
      x,
    });

    if (hasLeft) queue.push({ idx: leftIdx, depth: depth + 1, x: x - spread, spread: spread / 1.9 });
    if (hasRight) queue.push({ idx: rightIdx, depth: depth + 1, x: x + spread, spread: spread / 1.9 });
  }

  return Array.from(valid.values());
}

export function generateBinaryTreeTrace(
  values: Array<number | null>,
  traversal: "preorder" | "inorder" | "postorder" | "bfs" = "inorder",
): VisualizerTrace<BinaryTreeState> {
  const nodes = buildTreeFromLevelOrder(values.slice(0, 15));
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const steps: Array<Omit<TraceStep<BinaryTreeState>, "index">> = [];
  const visitedIds: number[] = [];
  const order: number[] = [];

  if (nodes.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty binary tree.",
      state: { nodes: [], activeNodeId: null, visitedIds: [], order: [], traversal },
      variables: [{ name: "order", value: "[]" }],
    });
    return buildTrace("binary-tree", `Binary Tree (${traversal.toUpperCase()})`, { time: "O(n)", space: "O(h)" }, steps);
  }

  steps.push({
    operation: "INIT",
    caption: `Start ${traversal.toUpperCase()} traversal at root (${nodes[0]!.value}).`,
    state: { nodes, activeNodeId: nodes[0]!.id, visitedIds: [], order: [], traversal },
    variables: [{ name: "traversal", value: traversal }],
  });

  if (traversal === "bfs") {
    const q: number[] = [nodes[0]!.id];
    while (q.length > 0) {
      const id = q.shift()!;
      const node = nodeMap.get(id);
      if (!node) continue;
      visitedIds.push(id);
      order.push(node.value);
      steps.push({
        operation: "VISIT",
        caption: `Dequeue & visit node ${node.value}.`,
        state: {
          nodes,
          activeNodeId: id,
          visitedIds: [...visitedIds],
          order: [...order],
          traversal,
        },
        variables: [
          { name: "current", value: String(node.value), changed: true },
          { name: "order", value: `[${order.join(", ")}]`, changed: true },
        ],
      });
      if (node.left !== null) q.push(node.left);
      if (node.right !== null) q.push(node.right);
    }
  } else {
    const visit = (id: number | null) => {
      if (id === null) return;
      const node = nodeMap.get(id);
      if (!node) return;

      const recordVisit = () => {
        visitedIds.push(id);
        order.push(node.value);
        steps.push({
          operation: "VISIT",
          caption: `Visit node ${node.value} (${traversal}).`,
          state: {
            nodes,
            activeNodeId: id,
            visitedIds: [...visitedIds],
            order: [...order],
            traversal,
          },
          variables: [
            { name: "current", value: String(node.value), changed: true },
            { name: "order", value: `[${order.join(", ")}]`, changed: true },
          ],
        });
      };

      if (traversal === "preorder") {
        recordVisit();
        visit(node.left);
        visit(node.right);
      } else if (traversal === "inorder") {
        visit(node.left);
        recordVisit();
        visit(node.right);
      } else {
        visit(node.left);
        visit(node.right);
        recordVisit();
      }
    };
    visit(nodes[0]!.id);
  }

  steps.push({
    operation: "DONE",
    caption: `${traversal.toUpperCase()} complete: [${order.join(", ")}].`,
    state: { nodes, activeNodeId: null, visitedIds: [...visitedIds], order: [...order], traversal },
    variables: [{ name: "order", value: `[${order.join(", ")}]` }],
  });

  return buildTrace(
    "binary-tree",
    `Binary Tree (${traversal.toUpperCase()})`,
    { time: "O(n)", space: traversal === "bfs" ? "O(w)" : "O(h)" },
    steps,
  );
}

export function generateBstTrace(
  rawValues: number[],
  target: number,
): VisualizerTrace<BinaryTreeState> {
  const unique = Array.from(new Set(clampArray(rawValues, 11)));
  interface BstNode {
    id: number;
    value: number;
    left: number | null;
    right: number | null;
    depth: number;
    x: number;
  }
  const nodes: BstNode[] = [];

  const insert = (val: number) => {
    if (nodes.length === 0) {
      nodes.push({ id: 0, value: val, left: null, right: null, depth: 0, x: 50 });
      return;
    }
    let cur = 0;
    let spread = 24;
    while (true) {
      const node = nodes[cur]!;
      spread = Math.max(6, spread / 1.85);
      if (val < node.value) {
        if (node.left === null) {
          const id = nodes.length;
          node.left = id;
          nodes.push({ id, value: val, left: null, right: null, depth: node.depth + 1, x: node.x - spread });
          return;
        }
        cur = node.left;
      } else {
        if (node.right === null) {
          const id = nodes.length;
          node.right = id;
          nodes.push({ id, value: val, left: null, right: null, depth: node.depth + 1, x: node.x + spread });
          return;
        }
        cur = node.right;
      }
    }
  };

  unique.forEach(insert);

  const steps: Array<Omit<TraceStep<BinaryTreeState>, "index">> = [];
  if (nodes.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty BST.",
      state: { nodes: [], activeNodeId: null, visitedIds: [], order: [], traversal: "inorder" },
      variables: [{ name: "found", value: "false" }],
    });
    return buildTrace("bst", "Binary Search Tree (Search)", { time: "O(h)", space: "O(1)" }, steps);
  }

  let cur: number | null = 0;
  const visited: number[] = [];
  const pathVals: number[] = [];

  steps.push({
    operation: "INIT",
    caption: `Search for ${target} starting at BST root (${nodes[0]!.value}).`,
    state: { nodes, activeNodeId: 0, visitedIds: [], order: [], traversal: "inorder" },
    variables: [{ name: "target", value: String(target) }],
  });

  while (cur !== null) {
    const node: BstNode = nodes[cur]!;
    visited.push(cur);
    pathVals.push(node.value);

    if (node.value === target) {
      steps.push({
        operation: "FOUND",
        caption: `node.value (${node.value}) == ${target}: target found!`,
        state: {
          nodes,
          activeNodeId: cur,
          visitedIds: [...visited],
          order: [...pathVals],
          traversal: "inorder",
        },
        variables: [
          { name: "current", value: String(node.value), changed: true },
          { name: "found", value: "true", changed: true },
        ],
      });
      return buildTrace("bst", "Binary Search Tree (Search)", { time: "O(h)", space: "O(1)" }, steps);
    }

    const goLeft: boolean = target < node.value;
    steps.push({
      operation: goLeft ? "GO_LEFT" : "GO_RIGHT",
      caption: `${target} ${goLeft ? "<" : ">"} ${node.value}: move to ${goLeft ? "left" : "right"} child.`,
      state: {
        nodes,
        activeNodeId: cur,
        visitedIds: [...visited],
        order: [...pathVals],
        traversal: "inorder",
      },
      variables: [
        { name: "current", value: String(node.value), changed: true },
        { name: "branch", value: goLeft ? "left" : "right", changed: true },
      ],
    });
    cur = goLeft ? node.left : node.right;
  }

  steps.push({
    operation: "NOT_FOUND",
    caption: `Reached null child; ${target} is not in BST.`,
    state: { nodes, activeNodeId: null, visitedIds: [...visited], order: [...pathVals], traversal: "inorder" },
    variables: [{ name: "found", value: "false", changed: true }],
  });

  return buildTrace("bst", "Binary Search Tree (Search)", { time: "O(h)", space: "O(1)" }, steps);
}

export interface HeapState {
  heap: number[];
  highlighted: number[];
  extracted: number[];
}

export function generateHeapTrace(
  rawValues: number[],
  extractCount = 2,
): VisualizerTrace<HeapState> {
  const input = clampArray(rawValues, 11);
  const heap: number[] = [];
  const extracted: number[] = [];
  const steps: Array<Omit<TraceStep<HeapState>, "index">> = [];

  steps.push({
    operation: "INIT",
    caption: "Initialize empty Min-Heap.",
    state: { heap: [], highlighted: [], extracted: [] },
    variables: [{ name: "size", value: "0" }],
  });

  for (const val of input) {
    heap.push(val);
    let idx = heap.length - 1;
    steps.push({
      operation: "INSERT",
      caption: `Insert ${val} at index ${idx}.`,
      state: { heap: [...heap], highlighted: [idx], extracted: [...extracted] },
      variables: [
        { name: "inserted", value: String(val), changed: true },
        { name: "size", value: String(heap.length), changed: true },
      ],
    });

    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (heap[parent]! <= heap[idx]!) break;
      const tmp = heap[parent]!;
      heap[parent] = heap[idx]!;
      heap[idx] = tmp;
      steps.push({
        operation: "SIFT_UP",
        caption: `Bubble up: swap ${heap[parent]} (idx ${idx}) with parent ${heap[idx]} (idx ${parent}).`,
        state: { heap: [...heap], highlighted: [parent, idx], extracted: [...extracted] },
        variables: [
          { name: "child", value: String(parent), changed: true },
          { name: "min", value: String(heap[0]), changed: parent === 0 },
        ],
      });
      idx = parent;
    }
  }

  const count = Math.min(Math.max(0, Math.trunc(extractCount)), heap.length);
  for (let c = 0; c < count; c++) {
    const minVal = heap[0]!;
    extracted.push(minVal);
    if (heap.length === 1) {
      heap.pop();
      steps.push({
        operation: "EXTRACT_MIN",
        caption: `Extract min ${minVal}; heap is now empty.`,
        state: { heap: [], highlighted: [], extracted: [...extracted] },
        variables: [{ name: "extracted", value: String(minVal), changed: true }],
      });
      break;
    }

    heap[0] = heap.pop()!;
    steps.push({
      operation: "EXTRACT_MIN",
      caption: `Extract min ${minVal}; move last element ${heap[0]} to root.`,
      state: { heap: [...heap], highlighted: [0], extracted: [...extracted] },
      variables: [
        { name: "extracted", value: String(minVal), changed: true },
        { name: "root", value: String(heap[0]), changed: true },
      ],
    });

    let idx = 0;
    while (true) {
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      let smallest = idx;
      if (left < heap.length && heap[left]! < heap[smallest]!) smallest = left;
      if (right < heap.length && heap[right]! < heap[smallest]!) smallest = right;
      if (smallest === idx) break;
      const tmp = heap[idx]!;
      heap[idx] = heap[smallest]!;
      heap[smallest] = tmp;
      steps.push({
        operation: "HEAPIFY_DOWN",
        caption: `Sink down: swap idx ${idx} (${heap[smallest]}) with smaller child idx ${smallest} (${heap[idx]}).`,
        state: { heap: [...heap], highlighted: [idx, smallest], extracted: [...extracted] },
        variables: [
          { name: "idx", value: String(smallest), changed: true },
          { name: "min", value: String(heap[0]) },
        ],
      });
      idx = smallest;
    }
  }

  steps.push({
    operation: "DONE",
    caption: `Heap operations complete. Min-heap: [${heap.join(", ")}].`,
    state: { heap: [...heap], highlighted: heap.length > 0 ? [0] : [], extracted: [...extracted] },
    variables: [{ name: "extracted", value: `[${extracted.join(", ")}]` }],
  });

  return buildTrace("heap", "Min-Heap (Insert, Extract-Min & Heapify)", { time: "O(log n) per op", space: "O(n)" }, steps);
}
