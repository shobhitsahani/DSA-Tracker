import type { DSAPhase, DSAProblem } from "./schema";

export const dsaPhases7To12: DSAPhase[] = [
  {
    id: "dsa-phase-7",
    order: 7,
    title: "Stacks, Queues & Monotonic Stack",
    subtitle: "LIFO/FIFO mechanics, expression evaluation, and O(n) next-greater/smaller scans",
    summary:
      "Master stack and queue fundamentals in Python, then unlock the monotonic stack invariant to solve next-greater-element, span, and histogram problems in linear time.",
    estimatedWeeks: 1,
    visualizerId: "monotonic-stack",
    lesson: {
      id: "dsa-lesson-7",
      phaseId: "dsa-phase-7",
      title: "Stacks, Queues & the Monotonic Stack Invariant",
      visualizerId: "monotonic-stack",
      estimatedMinutes: 55,
      sections: {
        overview:
          "A stack enforces Last-In, First-Out (LIFO) ordering, making it ideal whenever the most recently seen unresolved item must be matched or resolved first (brackets, nested scopes, undo history, RPN expressions). A queue enforces First-In, First-Out (FIFO) ordering via `collections.deque` for O(1) `append` and `popleft`. The Monotonic Stack extends a plain stack by maintaining elements in strictly increasing or decreasing order: whenever a new element violates monotonicity, we pop and finalize the pending answers for all violated elements in amortized O(n) time.",
        prerequisites: [
          "Amortized O(1) Python `list.append()` and `list.pop()` operations",
          "Using `collections.deque` for O(1) FIFO queue operations (never `list.pop(0)`)",
          "Single-pass array iteration and index-based vs value-based tracking",
        ],
        whenToUse: [
          "Matching nested delimiters, HTML/XML tags, or evaluating postfix/infix expressions",
          "Finding the Next Greater Element, Next Smaller Element, or Previous Smaller Element for every index",
          "Computing spans, temperatures until warmer day, or maximal rectangle areas bounded by shorter bars",
          "Removing k digits or characters greedily to form a lexicographically smallest/largest result",
        ],
        whenNotToUse: [
          "You need random access to arbitrary middle elements or binary search over a sorted structure",
          "You need global min/max across non-contiguous arbitrary deletions (use a heap or balanced BST)",
          "Subarray problems where window bounds shrink from the left independently of order (use Sliding Window or Monotonic Deque)",
        ],
        coreInvariants: [
          "Plain Stack: Every pushed item represents an unresolved obligation; popping resolves the most recent open obligation.",
          "Monotonic Decreasing Stack (for Next Greater): Elements in the stack (stored as indices) have values in non-increasing order from bottom to top; no popped element can ever be the next greater for a future item.",
          "Monotonic Increasing Stack (for Next Smaller / Histogram): Every bar remaining in the stack has height <= the current bar, so popping at index `i` reveals `i` as the strict right boundary for the popped bar.",
          "Amortized O(n) Guarantee: Each index is pushed at most once and popped at most once across the entire loop.",
        ],
        visualWalkthrough:
          "Dry run — Daily Temperatures on `temps = [73, 74, 75, 71, 69, 72, 76, 73]` with a monotonic decreasing stack of indices:\n" +
          "1. i=0 (73): stack=[] -> push 0. stack=[0(73)].\n" +
          "2. i=1 (74): 74 > temps[0](73) -> pop 0, ans[0]=1-0=1. Push 1. stack=[1(74)].\n" +
          "3. i=2 (75): 75 > temps[1](74) -> pop 1, ans[1]=2-1=1. Push 2. stack=[2(75)].\n" +
          "4. i=3 (71): 71 <= 75 -> push 3. stack=[2(75), 3(71)].\n" +
          "5. i=4 (69): 69 <= 71 -> push 4. stack=[2(75), 3(71), 4(69)].\n" +
          "6. i=5 (72): 72 > 69 -> pop 4, ans[4]=5-4=1; 72 > 71 -> pop 3, ans[3]=5-3=2; 72 <= 75 -> stop. Push 5. stack=[2(75), 5(72)].\n" +
          "7. i=6 (76): pop 5 (ans[5]=1), pop 2 (ans[2]=4). Push 6. stack=[6(76)].\n" +
          "8. i=7 (73): push 7. stack=[6(76), 7(73)]. Remaining indices stay 0.\n" +
          "Final `ans = [1, 1, 4, 2, 1, 1, 0, 0]`.",
        pythonTemplate:
          "def next_greater_indices(nums: list[int]) -> list[int]:\n" +
          "    n = len(nums)\n" +
          "    ans = [-1] * n\n" +
          "    stack: list[int] = []  # monotonic decreasing values via indices\n" +
          "\n" +
          "    for i, val in enumerate(nums):\n" +
          "        while stack and nums[stack[-1]] < val:\n" +
          "            prev_idx = stack.pop()\n" +
          "            ans[prev_idx] = i - prev_idx\n" +
          "        stack.append(i)\n" +
          "\n" +
          "    return ans",
        templateAnnotations: [
          {
            line: "ans = [-1] * n",
            explanation:
              "Pre-populate default answers for elements that never encounter a strictly greater element to their right.",
          },
          {
            line: "stack: list[int] = []",
            explanation:
              "Store indices rather than raw values so we can compute distances (`i - prev_idx`) and look up `nums[idx]` in O(1).",
          },
          {
            line: "while stack and nums[stack[-1]] < val:",
            explanation:
              "Strict `<` resolves Next Greater Element; use `<=` for Next Greater or Equal, and flip to `>` for Next Smaller Element.",
          },
          {
            line: "prev_idx = stack.pop()",
            explanation:
              "Popping finalizes `prev_idx` permanently; each index enters and leaves `stack` at most once.",
          },
          {
            line: "stack.append(i)",
            explanation:
              "Always push the current index after resolving all smaller predecessors so the stack stays monotonic.",
          },
        ],
        complexityAnalysis: {
          time: "O(n)",
          space: "O(n)",
          explanation:
            "Despite the inner `while` loop, every index is appended once and popped at most once, yielding at most 2n stack operations. Worst-case space is O(n) when the input is strictly decreasing.",
        },
        variants: [
          {
            name: "Circular Monotonic Stack",
            description:
              "Iterate `2 * n` steps using `i % n` and only push indices during the first pass (`i < n`) to wrap around arrays.",
            exampleProblemId: 66,
          },
          {
            name: "Histogram / Left-and-Right Smaller Bounds",
            description:
              "Maintain a monotonic increasing stack; when `h < heights[stack[-1]]` pops `mid`, the new `stack[-1]` is its previous smaller index and `i` is its next smaller index.",
            exampleProblemId: 67,
          },
          {
            name: "Greedy Lexicographical Monotonic Stack",
            description:
              "Pop larger digits while budget `k > 0` remains to minimize the resulting number or string.",
            exampleProblemId: 70,
          },
          {
            name: "Auxiliary State Stack",
            description:
              "Store `(value, current_min)` tuples or a parallel `min_stack` to support O(1) `getMin()` alongside LIFO operations.",
            exampleProblemId: 62,
          },
        ],
        edgeCases: [
          "Empty input or single-element array (stack has nothing to pop; default values must be valid)",
          "All equal elements (decide carefully between strict `<` vs `<=` to avoid wrong spans or duplicate area counts)",
          "Strictly sorted or reverse-sorted inputs (tests maximum stack depth O(n) vs zero pops)",
          "Sentinel flushing at the end (e.g., appending `0` height in Largest Rectangle in Histogram so remaining bars pop)",
          "Leading zeros after greedy digit removal in Remove K Digits (must strip leading `'0'` and return `'0'` if empty)",
        ],
        commonMistakes: [
          {
            mistake: "Storing values instead of indices on a monotonic stack.",
            fix: "Always store indices (or `(index, value)` pairs) when you need distances, widths, or original positions.",
          },
          {
            mistake: "Using `list.pop(0)` to simulate a queue in Python.",
            fix: "Use `collections.deque` and `popleft()` for O(1) dequeue; `list.pop(0)` is O(n) and turns O(n) BFS into O(n^2).",
          },
          {
            mistake: "Forgetting to flush remaining bars at the end of Largest Rectangle in Histogram.",
            fix: "Append a sentinel `0` height or iterate `i` from `0` to `n` treating `i == n` as height `0`.",
          },
          {
            mistake: "Confusing Python integer division toward negative infinity (`//`) with truncation toward zero in RPN evaluation.",
            fix: "Use `int(a / b)` in Python 3 for truncation toward zero (e.g., `int(-3 / 2) == -1`, whereas `-3 // 2 == -2`).",
          },
        ],
        interviewTips: [
          "State the monotonic invariant aloud before coding: 'My stack holds indices of unresolved elements in decreasing order of value.'",
          "Explain why the nested `while` loop is still O(n) amortized using the push-once, pop-once accounting argument.",
          "Self-assessment check: Can you derive both the left boundary and right boundary of a popped bar in one pass for Histogram?",
          "Completion checklist: Solve Valid Parentheses, Min Stack, Daily Temperatures, and Largest Rectangle in Histogram cleanly without looking up sentinel tricks.",
        ],
        practiceBridge:
          "Problems 61-63 build core stack fluency (matching delimiters, O(1) min tracking, expression evaluation). Problems 64-66 introduce monotonic decreasing stacks on linear and circular arrays. Problems 67-70 apply monotonic stacks to 2D histogram geometry, sorted fleet collisions, streaming spans, and greedy digit removal.",
        summaryTakeaways: [
          "Use Python `list` (`append`/`pop`) for stacks and `collections.deque` (`append`/`popleft`) for queues.",
          "Store indices on monotonic stacks so widths and distances are trivial (`i - prev_idx`).",
          "Each element is pushed once and popped once -> O(n) amortized time even with a `while` loop inside `for`.",
          "Always verify strict (`<`) vs non-strict (`<=`) comparison and whether a trailing sentinel is needed.",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-7-1",
        phaseId: "dsa-phase-7",
        title: "Stack & Queue Fundamentals in Python",
        summary: "LIFO lists, FIFO deques, delimiter matching, O(1) Min Stack, and RPN evaluation.",
        order: 1,
        estimatedMinutes: 60,
        subtopics: [
          {
            id: "dsa-subtopic-7-1-1",
            title: "LIFO Stack with list vs FIFO Queue with collections.deque",
            order: 1,
            summary: "O(1) append/pop vs O(1) popleft and why list.pop(0) degrades to O(n).",
          },
          {
            id: "dsa-subtopic-7-1-2",
            title: "Delimiter Matching & Expression Evaluation",
            order: 2,
            summary: "Balanced brackets, operator precedence, and Reverse Polish Notation with int(a / b).",
          },
          {
            id: "dsa-subtopic-7-1-3",
            title: "Auxiliary State Stacks (Min Stack)",
            order: 3,
            summary: "Maintaining running extrema per stack frame in O(1) time.",
          },
        ],
        resources: [
          {
            id: "dsa-res-7-1",
            title: "Python Docs: Using Lists as Stacks",
            url: "https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "dsa-res-7-2",
            title: "GeeksforGeeks: Stack Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/stack-data-structure/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
      },
      {
        id: "dsa-topic-7-2",
        phaseId: "dsa-phase-7",
        title: "Monotonic Stack Patterns",
        summary: "Next Greater/Smaller Element, circular wraparound, histogram rectangles, and greedy pruning.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "dsa-subtopic-7-2-1",
            title: "Monotonic Decreasing Stack (Next Greater / Span)",
            order: 1,
            summary: "Resolving Daily Temperatures, Stock Span, and Next Greater Element I & II in O(n).",
          },
          {
            id: "dsa-subtopic-7-2-2",
            title: "Monotonic Increasing Stack & Histogram Area",
            order: 2,
            summary: "Finding left and right smaller boundaries in one pass with sentinel flushing.",
          },
          {
            id: "dsa-subtopic-7-2-3",
            title: "Greedy Monotonic Stack & Fleet Merging",
            order: 3,
            summary: "Remove K Digits and Car Fleet collision-time monotonic checks.",
          },
        ],
        resources: [
          {
            id: "dsa-res-7-3",
            title: "CP-Algorithms: Minimum Stack / Minimum Queue",
            url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "dsa-res-7-4",
            title: "GeeksforGeeks: Introduction to Monotonic Stack",
            url: "https://www.geeksforgeeks.org/dsa/introduction-to-monotonic-stack-2/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
      },
    ],
    problemIds: [61, 62, 63, 64, 65, 66, 67, 68, 69, 70],
    resources: [
      {
        id: "dsa-res-7-phase-1",
        title: "Python Docs: Using Lists as Stacks",
        url: "https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks",
        kind: "python_docs",
        source: "Python 3 Docs",
      },
      {
        id: "dsa-res-7-phase-2",
        title: "CP-Algorithms: Stack & Queue Modification",
        url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "dsa-res-7-phase-3",
        title: "GeeksforGeeks: Introduction to Monotonic Stack",
        url: "https://www.geeksforgeeks.org/dsa/introduction-to-monotonic-stack-2/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
    ],
  },
  {
    id: "dsa-phase-8",
    order: 8,
    title: "Linked Lists & Pointer Manipulation",
    subtitle: "In-place pointer rewiring, dummy nodes, Floyd's cycle detection, and LRU cache foundation",
    summary:
      "Build surgical pointer discipline with dummy sentinel nodes, fast-and-slow pointers for midpoint/cycle detection, multi-step list rewiring, and the doubly-linked list + hash map pattern behind LRU Cache.",
    estimatedWeeks: 1,
    visualizerId: "linked-list",
    lesson: {
      id: "dsa-lesson-8",
      phaseId: "dsa-phase-8",
      title: "Linked List Pointer Mechanics, Floyd's Algorithm & LRU Architecture",
      visualizerId: "linked-list",
      estimatedMinutes: 60,
      sections: {
        overview:
          "Unlike arrays, singly and doubly linked lists store elements in non-contiguous heap nodes connected by `next` (and `prev`) references. They trade O(1) random indexing for O(1) structural splicing once a pointer is positioned. Mastering linked lists requires four core techniques: (1) Dummy sentinel nodes (`dummy = ListNode(0, head)`) to eliminate head-mutation edge cases, (2) Fast & Slow pointers (Floyd's tortoise and hare) for O(1)-space midpoint discovery and cycle detection, (3) Three-pointer in-place reversal (`prev`, `curr`, `nxt`), and (4) Doubly-linked lists paired with a hash map for O(1) LRU Cache promotion and eviction.",
        prerequisites: [
          "Python object references and aliasing (`a = b` copies a reference, not a node)",
          "Two-pointer invariants on linear sequences",
          "Hash map O(1) key-to-node lookup concept",
        ],
        whenToUse: [
          "In-place node reordering, reversal, or k-group chunking with O(1) auxiliary space",
          "Cycle detection or finding the start of a cycle without a visited set",
          "Finding the middle node or kth-from-end node in a single pass",
          "O(1) insert/delete/move-to-front operations when holding a direct node reference (e.g., LRU Cache)",
        ],
        whenNotToUse: [
          "You need O(1) random access by index or binary search (use a Python list/array)",
          "Cache locality and memory overhead matter (each `ListNode` carries pointer overhead)",
          "Read-heavy workloads where reversing or scanning can be done on an array directly",
        ],
        coreInvariants: [
          "Dummy Head Invariant: `dummy.next` always points to the current head of the result list, so deleting or prepending at index 0 uses the exact same code as middle nodes.",
          "Reversal Invariant: Before overwriting `curr.next = prev`, always save `nxt = curr.next`; at every step `prev` heads the reversed prefix and `curr` heads the unreversed suffix.",
          "Floyd's Cycle Entry Invariant: If `slow` (1 step) and `fast` (2 steps) meet at distance `k` into a cycle of length `C` after `L` steps before the cycle, resetting one pointer to `head` and advancing both by 1 step guarantees they meet at the cycle entry in `L` steps.",
          "LRU Cache Connection: A doubly linked list with sentinel `head` (MRU) and `tail` (LRU) nodes plus a `dict[key, Node]` achieves O(1) `get` and `put` because removing a known node requires only rewiring `node.prev.next` and `node.next.prev`.",
        ],
        visualWalkthrough:
          "Dry run — Reverse Linked List `1 -> 2 -> 3 -> None`:\n" +
          "Init: `prev = None`, `curr = 1`.\n" +
          "Step 1: `nxt = 2`, `1.next = None`, `prev = 1`, `curr = 2`. List: `None <- 1   2 -> 3 -> None`.\n" +
          "Step 2: `nxt = 3`, `2.next = 1`, `prev = 2`, `curr = 3`. List: `None <- 1 <- 2   3 -> None`.\n" +
          "Step 3: `nxt = None`, `3.next = 2`, `prev = 3`, `curr = None`. Loop ends.\n" +
          "Return `prev` (`3 -> 2 -> 1 -> None`).\n\n" +
          "Dry run — Floyd's Cycle Entry on `1 -> 2 -> 3 -> 4 -> 2` (entry at 2, L=1, C=3):\n" +
          "Start: `slow=1, fast=1`. Move 1: `slow=2, fast=3`. Move 2: `slow=3, fast=2`. Move 3: `slow=4, fast=4` (meet!).\n" +
          "Reset `slow=1`, keep `fast=4`. Advance both by 1: `slow=2, fast=2` -> meet at cycle entry `2`!",
        pythonTemplate:
          "class ListNode:\n" +
          "    def __init__(self, val: int = 0, next: 'ListNode | None' = None):\n" +
          "        self.val = val\n" +
          "        self.next = next\n" +
          "\n" +
          "def detect_cycle_and_reverse_prefix(head: ListNode | None) -> ListNode | None:\n" +
          "    # 1. Floyd's Cycle Detection\n" +
          "    slow = fast = head\n" +
          "    while fast and fast.next:\n" +
          "        slow = slow.next  # type: ignore[assignment]\n" +
          "        fast = fast.next.next\n" +
          "        if slow is fast:\n" +
          "            entry = head\n" +
          "            while entry is not slow:\n" +
          "                entry = entry.next  # type: ignore[assignment]\n" +
          "                slow = slow.next  # type: ignore[assignment]\n" +
          "            return entry\n" +
          "\n" +
          "    # 2. Safe Dummy-Head In-Place Reversal (when acyclic)\n" +
          "    prev: ListNode | None = None\n" +
          "    curr = head\n" +
          "    while curr:\n" +
          "        nxt = curr.next\n" +
          "        curr.next = prev\n" +
          "        prev = curr\n" +
          "        curr = nxt\n" +
          "    return prev",
        templateAnnotations: [
          {
            line: "while fast and fast.next:",
            explanation:
              "Guards both `fast` and `fast.next` before dereferencing `fast.next.next` so even- and odd-length acyclic lists never raise AttributeError.",
          },
          {
            line: "if slow is fast:",
            explanation:
              "Compare node identity (`is`), never node values (`==`), because distinct nodes can share equal `.val`.",
          },
          {
            line: "while entry is not slow:",
            explanation:
              "Phase 2 of Floyd's algorithm: advancing `head` and the meeting point by 1 step each converges at the exact cycle entry.",
          },
          {
            line: "nxt = curr.next; curr.next = prev",
            explanation:
              "Capture the remainder of the list before reversing the link so we never lose access to subsequent nodes.",
          },
        ],
        complexityAnalysis: {
          time: "O(n)",
          space: "O(1)",
          explanation:
            "Pointer traversals, reversals, and Floyd's cycle detection visit each node a constant number of times using only a fixed number of pointer variables.",
        },
        variants: [
          {
            name: "Dummy Node + Gap-N Two Pointers",
            description:
              "Advance `fast` by `n + 1` steps from `dummy` so `slow` lands right before the target node to delete.",
            exampleProblemId: 76,
          },
          {
            name: "Midpoint + Reverse Second Half + Interleave",
            description:
              "Split the list at its middle with fast/slow pointers, reverse the second half, and weave nodes together.",
            exampleProblemId: 77,
          },
          {
            name: "Interleaved Node Cloning",
            description:
              "Splice cloned nodes directly after originals (`A -> A' -> B -> B'`), copy `random` pointers in O(1) space, then unweave.",
            exampleProblemId: 79,
          },
          {
            name: "Doubly Linked List + Hash Map (LRU Cache Connection)",
            description:
              "Sentinel `head` and `tail` doubly-linked nodes allow O(1) detachment and MRU insertion when combined with `cache[key] -> node`.",
            exampleProblemId: 80,
          },
        ],
        edgeCases: [
          "Empty list (`head is None`) or single-node list (`head.next is None`)",
          "Two-node list (often exposes off-by-one errors in midpoint splitting: first vs second middle)",
          "Removing the head node itself (handled automatically if `slow` starts at `dummy`)",
          "Self-loop on a 1-node list (`head.next is head`) in cycle detection",
          "Different list lengths or leftover carry in Add Two Numbers (`while l1 or l2 or carry:`)",
        ],
        commonMistakes: [
          {
            mistake: "Checking `slow.val == fast.val` instead of `slow is fast` in cycle detection.",
            fix: "Always compare node object identity with `is`; duplicate values are common.",
          },
          {
            mistake: "Forgetting to terminate the first half (`slow.next = None`) when splitting a list.",
            fix: "Explicitly sever the link between halves before reversing or merging to avoid accidental cycles.",
          },
          {
            mistake: "Mutating `head` directly without a `dummy` node when the head itself may be deleted or swapped.",
            fix: "Create `dummy = ListNode(0, head)` and return `dummy.next`.",
          },
          {
            mistake: "Forgetting to check `fast.next` in `while fast and fast.next:`.",
            fix: "Always guard `fast` and `fast.next` before reading `fast.next.next`.",
          },
        ],
        interviewTips: [
          "Draw 3-4 boxes with arrows on the whiteboard and update pointers one arrow at a time.",
          "Immediately introduce `dummy = ListNode(0, head)` whenever the head can change — interviewers see it as clean engineering.",
          "Connect doubly-linked lists to LRU Cache: explain how `node.prev` + `node.next` enables O(1) deletion without searching.",
          "Self-assessment check: Can you prove why Floyd's Phase 2 finds the cycle entry (`L = k*C - x`) in 30 seconds?",
        ],
        practiceBridge:
          "Problems 71-72 establish reversal and dummy-head merging. Problems 73-76 drill fast/slow pointers for cycle detection, cycle entry, midpoint, and gap-N deletion. Problems 77-80 combine these primitives into multi-phase rewiring (Reorder List), digit carry simulation, O(1)-space random pointer cloning, and K-group reversal.",
        summaryTakeaways: [
          "Use `dummy = ListNode(0, head)` whenever head deletion or insertion is possible.",
          "Fast/slow pointers find midpoints and cycles in O(n) time and O(1) space.",
          "Always save `nxt = curr.next` before reversing `curr.next = prev`.",
          "Doubly-linked list + hash map is the canonical O(1) foundation for LRU Cache.",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-8-1",
        phaseId: "dsa-phase-8",
        title: "Dummy Nodes & In-Place Reversal",
        summary: "Sentinel head patterns, 3-pointer reversal, merging, and k-group chunk rewiring.",
        order: 1,
        estimatedMinutes: 60,
        subtopics: [
          {
            id: "dsa-subtopic-8-1-1",
            title: "Dummy Sentinel Nodes",
            order: 1,
            summary: "Eliminating special cases for empty lists and head mutations.",
          },
          {
            id: "dsa-subtopic-8-1-2",
            title: "Iterative & K-Group Reversal",
            order: 2,
            summary: "Maintaining prev/curr/nxt and reconnecting group boundaries.",
          },
        ],
        resources: [
          {
            id: "dsa-res-8-1",
            title: "GeeksforGeeks: Linked List Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/linked-list-data-structure/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "dsa-res-8-2",
            title: "MIT 6.006 Lecture 2: Data Structures",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec2/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "dsa-topic-8-2",
        phaseId: "dsa-phase-8",
        title: "Fast & Slow Pointers & LRU Connection",
        summary: "Floyd's cycle detection, cycle entry proof, gap-N pointers, and doubly-linked LRU mechanics.",
        order: 2,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "dsa-subtopic-8-2-1",
            title: "Floyd's Tortoise & Hare (Cycle & Entry)",
            order: 1,
            summary: "Detecting cycles and locating the exact entry node in O(1) space.",
          },
          {
            id: "dsa-subtopic-8-2-2",
            title: "Midpoint, Gap-N Deletion & Reorder List",
            order: 2,
            summary: "Composing fast/slow split + reverse + merge.",
          },
          {
            id: "dsa-subtopic-8-2-3",
            title: "Doubly Linked Lists & LRU Cache Connection",
            order: 3,
            summary: "How sentinel head/tail DLL nodes + dict yield O(1) eviction and promotion.",
          },
        ],
        resources: [
          {
            id: "dsa-res-8-3",
            title: "Python Docs: collections.deque (Doubly Linked)",
            url: "https://docs.python.org/3/library/collections.html#collections.deque",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "dsa-res-8-4",
            title: "NeetCode: DSA for Beginners",
            url: "https://neetcode.io/courses/dsa-for-beginners/0",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
      },
    ],
    problemIds: [71, 72, 73, 74, 75, 76, 77, 78, 79, 80],
    resources: [
      {
        id: "dsa-res-8-phase-1",
        title: "GeeksforGeeks: Linked List Data Structure",
        url: "https://www.geeksforgeeks.org/dsa/linked-list-data-structure/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "dsa-res-8-phase-2",
        title: "MIT 6.006 Lecture 2: Data Structures",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec2/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "dsa-phase-9",
    order: 9,
    title: "Binary Trees — DFS & BFS",
    subtitle: "Recursive & iterative Preorder/Inorder/Postorder DFS, Level-Order BFS, and bottom-up tree DP",
    summary:
      "Separate recursive DFS, iterative stack-based DFS (Pre/In/Postorder), and deque-based Level-Order BFS cleanly, then master bottom-up subtree aggregation for diameter, balance, LCA, and max path sum.",
    estimatedWeeks: 2,
    visualizerId: "binary-tree",
    lesson: {
      id: "dsa-lesson-9",
      phaseId: "dsa-phase-9",
      title: "Recursive DFS, Iterative DFS & Level-Order BFS on Binary Trees",
      visualizerId: "binary-tree",
      estimatedMinutes: 70,
      sections: {
        overview:
          "Binary tree problems split cleanly into two families: Depth-First Search (DFS) and Breadth-First Search (BFS). DFS explores a branch completely before backtracking and comes in three visit orders — Preorder (Root-Left-Right, top-down state passing), Inorder (Left-Root-Right, sorted order in BSTs), and Postorder (Left-Right-Root, bottom-up subtree aggregation). Both recursive call-stack DFS and iterative explicit-stack DFS run in O(n) time and O(h) space. Level-Order BFS uses `collections.deque` to process nodes depth-by-depth in O(n) time and O(w) space (where w <= n/2 is max tree width).",
        prerequisites: [
          "Recursion fundamentals and call stack frame LIFO behavior",
          "Explicit stack (`list`) and FIFO queue (`collections.deque`) mechanics",
          "Tree height `h` bounds: O(log n) balanced vs O(n) skewed",
        ],
        whenToUse: [
          "Preorder DFS: Cloning/serializing trees, passing top-down path state or bounds",
          "Postorder DFS: Computing height, diameter, balance check, LCA, or max path sum from child results",
          "Iterative DFS: Avoiding Python's ~1000 recursion limit on skewed trees or building stateful iterators",
          "Level-Order BFS: Shortest depth, level-by-level grouping, right-side view, or zigzag traversal",
        ],
        whenNotToUse: [
          "Graph has cycles and no root-to-leaf tree guarantee (add a `visited` set — Phase 13)",
          "Tree has BST ordering and you only need a single root-to-leaf path (use O(h) BST search — Phase 10)",
        ],
        coreInvariants: [
          "Recursive DFS Contract: Every recursive call defines a clear base case (`if not node: return ...`) and a subtree return value.",
          "Iterative Preorder Stack: Push `right` before `left` so `left` pops first (LIFO).",
          "Iterative Postorder Stack: Either reverse a modified `Root-Right-Left` preorder or track `last_visited` to know when the right subtree has finished.",
          "Level-Order BFS Snapshot: Capture `level_size = len(queue)` at the start of each outer loop iteration so all nodes popped in that inner loop belong to the exact same depth.",
        ],
        visualWalkthrough:
          "Dry run on tree `1 -> (2, 3)` where `2 -> (4, 5)` and `3 -> (None, 6)`:\n" +
          "- Preorder (Root, L, R): `1 -> 2 -> 4 -> 5 -> 3 -> 6`\n" +
          "- Inorder (L, Root, R): `4 -> 2 -> 5 -> 1 -> 3 -> 6`\n" +
          "- Postorder (L, R, Root): `4 -> 5 -> 2 -> 6 -> 3 -> 1`\n" +
          "- Level-Order BFS (`deque`):\n" +
          "  - Level 0 (`size=1`): pop `1`, push `2, 3` -> `[1]`\n" +
          "  - Level 1 (`size=2`): pop `2` (push `4, 5`), pop `3` (push `6`) -> `[2, 3]`\n" +
          "  - Level 2 (`size=3`): pop `4, 5, 6` -> `[4, 5, 6]`.",
        pythonTemplate:
          "from collections import deque\n" +
          "\n" +
          "# 1. Recursive Postorder DFS (bottom-up height & diameter)\n" +
          "def dfs_postorder_diameter(root) -> int:\n" +
          "    best = 0\n" +
          "    def height(node) -> int:\n" +
          "        nonlocal best\n" +
          "        if not node:\n" +
          "            return 0\n" +
          "        lh, rh = height(node.left), height(node.right)\n" +
          "        best = max(best, lh + rh)\n" +
          "        return 1 + max(lh, rh)\n" +
          "    height(root)\n" +
          "    return best\n" +
          "\n" +
          "# 2. Iterative Preorder / Inorder / Postorder DFS\n" +
          "def iterative_inorder(root) -> list[int]:\n" +
          "    res, stack, curr = [], [], root\n" +
          "    while curr or stack:\n" +
          "        while curr:\n" +
          "            stack.append(curr)\n" +
          "            curr = curr.left\n" +
          "        curr = stack.pop()\n" +
          "        res.append(curr.val)\n" +
          "        curr = curr.right\n" +
          "    return res\n" +
          "\n" +
          "# 3. Level-Order BFS\n" +
          "def level_order_bfs(root) -> list[list[int]]:\n" +
          "    if not root:\n" +
          "        return []\n" +
          "    res, q = [], deque([root])\n" +
          "    while q:\n" +
          "        level = []\n" +
          "        for _ in range(len(q)):\n" +
          "            node = q.popleft()\n" +
          "            level.append(node.val)\n" +
          "            if node.left: q.append(node.left)\n" +
          "            if node.right: q.append(node.right)\n" +
          "        res.append(level)\n" +
          "    return res",
        templateAnnotations: [
          {
            line: "lh, rh = height(node.left), height(node.right)",
            explanation:
              "Postorder evaluates both children before updating `best` (diameter through `node`) and returning `1 + max(lh, rh)` (single-branch height to parent).",
          },
          {
            line: "while curr or stack:",
            explanation:
              "Iterative inorder walks as far left as possible, pops the deepest pending node, records it, then shifts to `curr.right`.",
          },
          {
            line: "for _ in range(len(q)):",
            explanation:
              "Freezes the current level width so newly enqueued children are processed in the next iteration.",
          },
        ],
        complexityAnalysis: {
          time: "O(n)",
          space: "O(h) DFS / O(n) BFS",
          explanation:
            "Every node is visited once in O(n) time. DFS uses O(h) stack space (O(log n) balanced, O(n) skewed). BFS uses O(w) queue space, which is up to n/2 = O(n) on a complete binary tree's bottom level.",
        },
        variants: [
          {
            name: "Bottom-Up Tree DP (Separate Return vs Global Best)",
            description:
              "Return a single-branch metric (height or max downward gain) to the parent while updating a two-branch global optimum (diameter or max path sum).",
            exampleProblemId: 90,
          },
          {
            name: "Simultaneous Dual-Tree DFS",
            description:
              "Recurse on `(p, q)` in lockstep to verify structural and value equality.",
            exampleProblemId: 83,
          },
          {
            name: "Level-Order Right Side View",
            description:
              "Record the last node (`i == level_size - 1`) of each BFS level, or use reverse preorder (`Root, Right, Left`) tracking `depth == len(res)`.",
            exampleProblemId: 89,
          },
          {
            name: "Postorder LCA Bubble-Up",
            description:
              "Return `node` if `node in (p, q)`; if both left and right subtrees return non-null, `node` is the Lowest Common Ancestor.",
            exampleProblemId: 88,
          },
        ],
        edgeCases: [
          "Empty tree (`root is None`)",
          "Single-node tree (diameter = 0, height = 1, max path sum = `root.val` even if negative)",
          "All-negative node values in Binary Tree Maximum Path Sum (never initialize `best = 0`, use `float('-inf')` and clamp child gains with `max(0, gain)`)",
          "Skewed linked-list-like tree of depth 10^4 (can hit Python recursion limit if recursive)",
        ],
        commonMistakes: [
          {
            mistake: "Initializing `max_path_sum = 0` instead of `float('-inf')`.",
            fix: "If all node values are negative, `0` wrongly beats the true negative maximum single-node path.",
          },
          {
            mistake: "Returning `lh + rh + node.val` (a split path) to the parent in Max Path Sum.",
            fix: "A path returned to a parent cannot fork; return `node.val + max(left_gain, right_gain)` while updating `best` with `node.val + left_gain + right_gain`.",
          },
          {
            mistake: "Calling `Balanced Binary Tree` height from scratch at every node (O(n^2)).",
            fix: "Return `-1` as a sentinel from bottom-up DFS as soon as any subtree is unbalanced for O(n) time.",
          },
        ],
        interviewTips: [
          "Explicitly state whether you are using top-down Preorder, bottom-up Postorder, or Level-Order BFS and why.",
          "For iterative DFS, be ready to write Iterative Inorder cleanly on demand — it is reused in Phase 10 BST problems.",
          "Self-assessment check: Can you explain why DFS space is O(h) while BFS space is O(w) = O(n) on balanced trees?",
        ],
        practiceBridge:
          "Problems 81-84 cover fundamental recursive/BFS traversal and structural comparisons. Problem 85 isolates Level-Order BFS. Problems 86-90 train bottom-up Postorder DFS and Tree DP (Diameter, Balanced Tree, LCA, Right Side View, and Maximum Path Sum).",
        summaryTakeaways: [
          "Preorder = top-down; Inorder = BST sorted order; Postorder = bottom-up aggregation; BFS = shortest depth / level-by-level.",
          "Freeze `len(q)` in BFS to process exactly one level per outer loop.",
          "In Tree DP (Diameter, Max Path Sum), separate what you *update globally* (two-branch) from what you *return* (one-branch).",
          "Use `-1` sentinel or `float('-inf')` to handle unbalanced early-exit and negative node values.",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-9-1",
        phaseId: "dsa-phase-9",
        title: "Recursive & Iterative DFS (Preorder, Inorder, Postorder)",
        summary: "Call-stack vs explicit-stack traversals and top-down vs bottom-up state.",
        order: 1,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "dsa-subtopic-9-1-1",
            title: "Recursive Preorder, Inorder, and Postorder",
            order: 1,
            summary: "Base cases, visit timing, and O(h) call-stack complexity.",
          },
          {
            id: "dsa-subtopic-9-1-2",
            title: "Iterative Stack-Based DFS",
            order: 2,
            summary: "Explicit stack templates for Preorder, Inorder, and Postorder.",
          },
        ],
        resources: [
          {
            id: "dsa-res-9-1",
            title: "GeeksforGeeks: Binary Tree Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/binary-tree-data-structure/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "dsa-res-9-2",
            title: "MIT 6.006 Lecture 6: Binary Trees",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec6/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "dsa-topic-9-2",
        phaseId: "dsa-phase-9",
        title: "Level-Order BFS & Bottom-Up Tree DP",
        summary: "Queue-based level snapshots, LCA, height/balance sentinels, and max path sum.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "dsa-subtopic-9-2-1",
            title: "Level-Order BFS with collections.deque",
            order: 1,
            summary: "Level-size snapshots for level order and right-side view.",
          },
          {
            id: "dsa-subtopic-9-2-2",
            title: "Bottom-Up Tree DP & Lowest Common Ancestor",
            order: 2,
            summary: "Single-pass diameter, balance check, LCA, and maximum path sum.",
          },
        ],
        resources: [
          {
            id: "dsa-res-9-3",
            title: "Python Docs: Using Lists as Queues (deque)",
            url: "https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-queues",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "dsa-res-9-4",
            title: "CP-Algorithms: Lowest Common Ancestor",
            url: "https://cp-algorithms.com/graph/lca.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
        ],
      },
    ],
    problemIds: [81, 82, 83, 84, 85, 86, 87, 88, 89, 90],
    resources: [
      {
        id: "dsa-res-9-phase-1",
        title: "GeeksforGeeks: Binary Tree Data Structure",
        url: "https://www.geeksforgeeks.org/dsa/binary-tree-data-structure/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "dsa-res-9-phase-2",
        title: "MIT 6.006 Lecture 6: Binary Trees",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec6/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
      {
        id: "dsa-res-9-phase-3",
        title: "CP-Algorithms: Lowest Common Ancestor",
        url: "https://cp-algorithms.com/graph/lca.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
    ],
  },
  {
    id: "dsa-phase-10",
    order: 10,
    title: "Binary Search Trees",
    subtitle: "Ordered tree invariants, O(h) search/insert/delete, controlled inorder iterators, and serialization",
    summary:
      "Leverage the BST ordering invariant for O(h) search, insertion, deletion, and LCA, use range-bounded validation and controlled inorder stacks, and master O(1)-space Morris traversal plus tree serialization.",
    estimatedWeeks: 1,
    visualizerId: "bst",
    lesson: {
      id: "dsa-lesson-10",
      phaseId: "dsa-phase-10",
      title: "BST Ordering Invariants, Inorder Properties & Structural Operations",
      visualizerId: "bst",
      estimatedMinutes: 55,
      sections: {
        overview:
          "A Binary Search Tree (BST) enforces a global ordering invariant: for every node `x`, all keys in `x.left` are strictly less than `x.val`, and all keys in `x.right` are strictly greater than `x.val`. This gives two superpowers: (1) Search, Insert, Delete, and LCA can prune half the tree at every step in O(h) time, and (2) an Inorder traversal (Left, Root, Right) visits all keys in sorted ascending order. Mastering BSTs also requires knowing when local parent-child checks fail (use `(low, high)` bounds) and how to pause/resume an inorder traversal via an explicit O(h) stack or O(1)-space Morris threading.",
        prerequisites: [
          "Binary tree DFS (Preorder and Iterative Inorder from Phase 9)",
          "Binary search halving intuition",
        ],
        whenToUse: [
          "Dynamic ordered set operations: search, insert, delete, predecessor/successor, kth smallest",
          "Finding LCA of two keys using value comparisons in O(h) time and O(1) space",
          "Validating whether a tree satisfies global ordering constraints",
          "Building a balanced BST from a sorted array via midpoint divide-and-conquer",
        ],
        whenNotToUse: [
          "Keys are unordered or tree structure is arbitrary (falls back to O(n) general Binary Tree DFS)",
          "You only need min/max priority without arbitrary predecessor/kth queries (use a Heap in Phase 11)",
        ],
        coreInvariants: [
          "Global BST Invariant: Every node must satisfy `low < node.val < high`, where `low` and `high` narrow as we descend (`(low, node.val)` left, `(node.val, high)` right).",
          "Inorder Sorted Property: Inorder traversal of a valid BST produces a strictly increasing sequence; any inversion (`prev.val >= curr.val`) detects a swapped or invalid node.",
          "Deletion by Inorder Successor: Removing a 2-child node replaces its value with the minimum of its right subtree (`succ`), then recursively deletes `succ` (which has at most 1 child).",
          "LCA Split Point: Moving down iteratively, the first node where `p.val` and `q.val` do not lie on the same side is their Lowest Common Ancestor.",
        ],
        visualWalkthrough:
          "Dry run — Validate BST on `[5, 1, 7, None, None, 4, 8]` (note `4` is in right subtree of `5`!):\n" +
          "1. `node=5`, bounds `(-inf, +inf)`: `5` valid.\n" +
          "2. Left `node=1`, bounds `(-inf, 5)`: `1` valid.\n" +
          "3. Right `node=7`, bounds `(5, +inf)`: `7` valid.\n" +
          "4. Left of `7`: `node=4`, bounds `(5, 7)`: `5 < 4 < 7` is FALSE! Returns `False`.\n" +
          "(A naive check `4 < 7` would have missed that `4 <= 5` violates the ancestor bound!)",
        pythonTemplate:
          "def validate_bst(root) -> bool:\n" +
          "    def dfs(node, low: float, high: float) -> bool:\n" +
          "        if not node:\n" +
          "            return True\n" +
          "        if not (low < node.val < high):\n" +
          "            return False\n" +
          "        return dfs(node.left, low, node.val) and dfs(node.right, node.val, high)\n" +
          "    return dfs(root, float('-inf'), float('inf'))\n" +
          "\n" +
          "def lca_bst_iterative(root, p, q):\n" +
          "    curr = root\n" +
          "    while curr:\n" +
          "        if p.val < curr.val and q.val < curr.val:\n" +
          "            curr = curr.left\n" +
          "        elif p.val > curr.val and q.val > curr.val:\n" +
          "            curr = curr.right\n" +
          "        else:\n" +
          "            return curr\n" +
          "    return None",
        templateAnnotations: [
          {
            line: "if not (low < node.val < high):",
            explanation:
              "Enforces strict inequality across all ancestor bounds, catching invalid nodes deep in a subtree.",
          },
          {
            line: "dfs(node.left, low, node.val)",
            explanation:
              "Tightens the upper bound to `node.val` when descending left while preserving the inherited lower bound.",
          },
          {
            line: "else: return curr",
            explanation:
              "As soon as `p` and `q` diverge (or one equals `curr`), `curr` is the LCA in O(h) time and O(1) space.",
          },
        ],
        complexityAnalysis: {
          time: "O(h) search/insert/delete/LCA; O(n) validate/recover/serialize",
          space: "O(1) iterative search/LCA; O(h) stack; O(1) Morris",
          explanation:
            "Balanced BSTs have `h = O(log n)`, while unbalanced/skewed BSTs degrade to `h = O(n)`. Controlled inorder iterators store at most `h` nodes on the stack.",
        },
        variants: [
          {
            name: "Controlled Inorder Stack (BST Iterator / Kth Smallest)",
            description:
              "Push left spine lazily on construction and after popping each node, giving O(1) amortized `next()` and O(h + k) kth-smallest.",
            exampleProblemId: 98,
          },
          {
            name: "Two-Child BST Deletion",
            description:
              "Replace the deleted node's value with its right-subtree minimum (inorder successor), then delete that successor.",
            exampleProblemId: 96,
          },
          {
            name: "Morris Inorder Traversal",
            description:
              "Temporarily thread each predecessor's right pointer to `curr` to achieve O(1) auxiliary space (e.g., Recover BST).",
            exampleProblemId: 99,
          },
          {
            name: "Preorder / BFS Codec Serialization",
            description:
              "Encode `None` markers explicitly (`'#'`) in Preorder DFS or BFS so the exact tree structure reconstructs unambiguously in O(n).",
            exampleProblemId: 100,
          },
        ],
        edgeCases: [
          "Node values equal to `-2^31` or `2^31 - 1` (use `float('-inf')` / `float('inf')` rather than fixed 32-bit sentinels)",
          "Deleting the root node or a node with 0, 1, or 2 children",
          "Recover BST where the two swapped nodes are adjacent in inorder vs non-adjacent (`first` and `second` pointers)",
          "Skewed BSTs causing `h = n` worst-case time and stack depth",
        ],
        commonMistakes: [
          {
            mistake: "Validating a BST by only checking `node.left.val < node.val < node.right.val`.",
            fix: "Pass `(low, high)` bounds down the recursion or verify strict monotonicity in an inorder traversal.",
          },
          {
            mistake: "In Recover BST, overwriting `first` when a second inversion occurs.",
            fix: "Set `first = prev` ONLY on the first inversion (`if first is None`), and always update `second = curr` on every inversion.",
          },
          {
            mistake: "Leaving temporary threads intact in Morris Traversal.",
            fix: "Always restore `pred.right = None` on the second visit so the tree is not corrupted.",
          },
        ],
        interviewTips: [
          "Always clarify whether duplicate values are allowed in the BST and where they go.",
          "Prefer iterative O(1)-space solutions for Search, Insert, and LCA in BSTs.",
          "Self-assessment check: Can you implement `BSTIterator` with O(h) space and O(1) amortized `next()` without collecting all nodes upfront?",
        ],
        practiceBridge:
          "Problems 91-93 cover O(h) search, insertion, and global range validation. Problems 94-96 apply controlled inorder stacks, iterative LCA splitting, and successor deletion. Problems 97-100 round out balanced construction, lazy BST iteration, O(1)-space Morris recovery, and full tree serialization.",
        summaryTakeaways: [
          "BST invariant is global: pass `(low, high)` bounds or check inorder monotonicity.",
          "Inorder traversal of a BST yields sorted keys; lazy left-spine stacks give O(h) space.",
          "Two-child deletion swaps with the inorder successor (min of right subtree).",
          "Iterative BST search, insert, and LCA run in O(h) time and O(1) space.",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-10-1",
        phaseId: "dsa-phase-10",
        title: "BST Operations & Validation",
        summary: "O(h) search, insert, successor deletion, LCA split, and range-bounded validation.",
        order: 1,
        estimatedMinutes: 60,
        subtopics: [
          {
            id: "dsa-subtopic-10-1-1",
            title: "Iterative Search, Insert, and LCA",
            order: 1,
            summary: "Pruning left/right in O(h) time and O(1) space.",
          },
          {
            id: "dsa-subtopic-10-1-2",
            title: "Range-Bounded Validation & Successor Deletion",
            order: 2,
            summary: "Enforcing (low, high) ancestor bounds and handling 0/1/2-child deletions.",
          },
        ],
        resources: [
          {
            id: "dsa-res-10-1",
            title: "GeeksforGeeks: Binary Search Tree Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/binary-search-tree-data-structure/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "dsa-res-10-2",
            title: "MIT 6.006 Lecture 7: Binary Search Trees",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec7/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "dsa-topic-10-2",
        phaseId: "dsa-phase-10",
        title: "Inorder Iterators, Morris & Serialization",
        summary: "Controlled inorder stack, O(1)-space Morris recovery, sorted-array build, and tree codecs.",
        order: 2,
        estimatedMinutes: 65,
        subtopics: [
          {
            id: "dsa-subtopic-10-2-1",
            title: "Controlled Inorder Stack & Kth Smallest",
            order: 1,
            summary: "Pausable O(h)-space inorder traversal for iterators and kth queries.",
          },
          {
            id: "dsa-subtopic-10-2-2",
            title: "Morris Traversal & Serialization Codecs",
            order: 2,
            summary: "Threading predecessors for O(1) space and encoding null markers.",
          },
        ],
        resources: [
          {
            id: "dsa-res-10-3",
            title: "NeetCode: DSA for Beginners",
            url: "https://neetcode.io/courses/dsa-for-beginners/0",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
      },
    ],
    problemIds: [91, 92, 93, 94, 95, 96, 97, 98, 99, 100],
    resources: [
      {
        id: "dsa-res-10-phase-1",
        title: "GeeksforGeeks: Binary Search Tree Data Structure",
        url: "https://www.geeksforgeeks.org/dsa/binary-search-tree-data-structure/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "dsa-res-10-phase-2",
        title: "MIT 6.006 Lecture 7: Binary Search Trees",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec7/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "dsa-phase-11",
    order: 11,
    title: "Heaps & Priority Queues",
    subtitle: "Binary heaps via heapq, Top-K streaming, Two-Heaps median, K-way merge, and greedy scheduling",
    summary:
      "Master Python's `heapq` min-heap, max-heap negation, size-K heap pruning, dual-heap median balancing, K-way sorted merging, and event-driven greedy priority queues.",
    estimatedWeeks: 1,
    visualizerId: "heap",
    lesson: {
      id: "dsa-lesson-11",
      phaseId: "dsa-phase-11",
      title: "Binary Heaps, Top-K Selection & Two-Heap Streaming Patterns",
      visualizerId: "heap",
      estimatedMinutes: 55,
      sections: {
        overview:
          "A binary heap is a complete binary tree stored compactly in an array where every parent is <= its children (min-heap) or >= its children (max-heap). It provides O(1) peek at the extremum, O(log n) push/pop, and O(n) bottom-up `heapify`. In Python, `heapq` implements a min-heap; simulate a max-heap by negating numeric keys (or wrapping custom comparables in tuples). Five patterns dominate interviews: (1) Size-K Top-K selection in O(n log k), (2) Simulation of repeated extrema extraction, (3) Two-Heaps (max-heap + min-heap) for O(1) streaming median, (4) K-way merge of sorted streams in O(N log k), and (5) Sort + Min-Heap greedy scheduling.",
        prerequisites: [
          "Complete binary tree array indexing (`parent=(i-1)//2`, `left=2*i+1`, `right=2*i+2`)",
          "Python `heapq` module (`heapify`, `heappush`, `heappop`, `heapreplace`)",
          "Tuple comparison in Python (tie-breakers to avoid comparing unorderable objects like `ListNode`)",
        ],
        whenToUse: [
          "Repeatedly querying or popping the current minimum or maximum from a changing collection",
          "Finding Top-K largest/smallest/closest elements in a stream with O(k) memory",
          "Maintaining a running median as numbers arrive (Two-Heaps pattern)",
          "Merging K sorted lists/arrays or scheduling tasks/intervals by earliest availability",
        ],
        whenNotToUse: [
          "You only need the global min/max once on a static array (use `min()`/`max()` in O(n))",
          "You need O(log n) arbitrary key search or range queries (use a sorted structure / BST)",
          "You need a single static Kth order statistic and O(n) average Quickselect is preferred",
        ],
        coreInvariants: [
          "Size-K Top-K Invariant: To find the K *largest* elements, maintain a *min-heap* of size <= K so the smallest candidate sits at `heap[0]` ready for O(log k) eviction.",
          "Two-Heaps Median Invariant: `low` (max-heap via negation) holds the smaller half, `high` (min-heap) holds the larger half, `max(low) <= min(high)`, and `0 <= len(low) - len(high) <= 1`.",
          "K-Way Merge Tuple Tie-Breaker: Push `(node.val, idx, node)` into `heapq` so Python never tries to compare two `ListNode` instances when values tie.",
          "Bottom-Up Heapify: `heapq.heapify(arr)` runs in O(n) time, faster than n individual `heappush` calls O(n log n).",
        ],
        visualWalkthrough:
          "Dry run — Two-Heaps Median on stream `[5, 15, 1, 3]` (`low` = max-heap via negation, `high` = min-heap):\n" +
          "1. Add `5`: push `-5` to `low`. `low=[-5]`, `high=[]`. `len(low)-len(high)=1`. Median = `5`.\n" +
          "2. Add `15`: push `-15` to `low`, pop max `15` to `high` -> `low=[-5]`, `high=[15]`. Median = `(5 + 15) / 2 = 10.0`.\n" +
          "3. Add `1`: push `-1` to `low`, move max `5` to `high` (`low=[-1], high=[5, 15]`), `len(high) > len(low)` so move min `5` back to `low` -> `low=[-5, -1]`, `high=[15]`. Median = `5`.\n" +
          "4. Add `3`: push `-3` to `low`, move max `5` to `high` -> `low=[-3, -1]`, `high=[5, 15]`. Median = `(3 + 5) / 2 = 4.0`.",
        pythonTemplate:
          "import heapq\n" +
          "\n" +
          "class MedianFinder:\n" +
          "    def __init__(self) -> None:\n" +
          "        self.low: list[int] = []   # max-heap (negated values)\n" +
          "        self.high: list[int] = []  # min-heap\n" +
          "\n" +
          "    def addNum(self, num: int) -> None:\n" +
          "        heapq.heappush(self.low, -num)\n" +
          "        heapq.heappush(self.high, -heapq.heappop(self.low))\n" +
          "        if len(self.high) > len(self.low):\n" +
          "            heapq.heappush(self.low, -heapq.heappop(self.high))\n" +
          "\n" +
          "    def findMedian(self) -> float:\n" +
          "        if len(self.low) > len(self.high):\n" +
          "            return float(-self.low[0])\n" +
          "        return (-self.low[0] + self.high[0]) / 2.0",
        templateAnnotations: [
          {
            line: "heapq.heappush(self.low, -num)",
            explanation:
              "Negates `num` because Python's `heapq` is a min-heap; `-self.low[0]` is always the maximum of the lower half.",
          },
          {
            line: "heapq.heappush(self.high, -heapq.heappop(self.low))",
            explanation:
              "Routes every new number through `low` into `high` so the ordering invariant `max(low) <= min(high)` always holds.",
          },
          {
            line: "if len(self.high) > len(self.low):",
            explanation:
              "Rebalances so `len(low)` equals `len(high)` or `len(high) + 1`, making median lookup O(1).",
          },
        ],
        complexityAnalysis: {
          time: "O(log n) per push/pop, O(n) heapify, O(1) peek",
          space: "O(k) for Top-K / K-way merge; O(n) for Two-Heaps",
          explanation:
            "Bounding heap size to `k` keeps each push/pop at O(log k) instead of O(log n). Bottom-up `heapify` takes linear time.",
        },
        variants: [
          {
            name: "Size-K Min-Heap for K Largest",
            description:
              "Keep a min-heap of size K; push new elements and pop if `len(heap) > k` (or use `heapq.heapreplace` when `val > heap[0]`).",
            exampleProblemId: 101,
          },
          {
            name: "K-Way Merge with Tie-Breaker",
            description:
              "Push `(val, list_idx, node)` for each non-empty list head; pop min and push its `.next`.",
            exampleProblemId: 107,
          },
          {
            name: "K-Way Min-Heap + Running Max (Smallest Range)",
            description:
              "Track `curr_max` across the K active pointers while popping `curr_min` from the min-heap.",
            exampleProblemId: 108,
          },
          {
            name: "Sort by Metric A + Min-Heap on Metric B",
            description:
              "Sort engineers/tasks by efficiency or enqueue time, then maintain the top-K speeds or shortest processing times in a min-heap.",
            exampleProblemId: 109,
          },
        ],
        edgeCases: [
          "`k == 0` or `k == len(nums)`",
          "Duplicate values in `K-Way Merge` causing `TypeError: '<' not supported between instances of 'ListNode'` if no tie-breaker index is included",
          "Empty lists inside `lists` for Merge K Sorted Lists",
          "CPU idle time jumps in Single-Threaded CPU when the available-task heap is empty (`time = max(time, next_enqueue_time)`)",
        ],
        commonMistakes: [
          {
            mistake: "Using a max-heap of size N for Top-K Largest instead of a min-heap of size K.",
            fix: "A min-heap of size K uses O(k) space and O(n log k) time rather than O(n) space.",
          },
          {
            mistake: "Pushing `(node.val, node)` into `heapq` without a unique tie-breaker.",
            fix: "Push `(node.val, i, node)` where `i` is a unique integer index.",
          },
          {
            mistake: "Forgetting to negate back (`-heapq.heappop(h)`) when reading from a negated max-heap.",
            fix: "Wrap push/pop or name the heap `max_heap` and negate consistently on both push and read.",
          },
        ],
        interviewTips: [
          "Always state why `heapq.heapify` is O(n) while n `heappush` calls are O(n log n).",
          "Know when to use a min-heap vs max-heap for Top-K (it's the opposite of what beginners guess!).",
          "Self-assessment check: Can you explain why `MedianFinder` routes every element through `low` then `high`?",
        ],
        practiceBridge:
          "Problems 101-104 cover size-K heaps, max-heap simulation, and Quickselect vs heap tradeoffs. Problems 105-106 teach greedy max-heap scheduling and Two-Heaps median. Problems 107-110 apply K-way merging and sort+heap event simulation.",
        summaryTakeaways: [
          "Python `heapq` is a min-heap; negate numbers for max-heap.",
          "K largest -> size-K min-heap; K smallest -> size-K max-heap.",
          "Include a unique integer tie-breaker in tuples containing custom objects.",
          "Two-Heaps (`low` max-heap, `high` min-heap) maintains streaming median in O(log n) / O(1).",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-11-1",
        phaseId: "dsa-phase-11",
        title: "Heap Mechanics & Top-K Patterns",
        summary: "heapq internals, O(n) heapify, max-heap negation, and size-K selection.",
        order: 1,
        estimatedMinutes: 55,
        subtopics: [
          {
            id: "dsa-subtopic-11-1-1",
            title: "Python heapq & Max-Heap Simulation",
            order: 1,
            summary: "heappush, heappop, heapify O(n), and negation patterns.",
          },
          {
            id: "dsa-subtopic-11-1-2",
            title: "Top-K Selection & Quickselect Tradeoffs",
            order: 2,
            summary: "O(n log k) streaming heap vs O(n) average Quickselect.",
          },
        ],
        resources: [
          {
            id: "dsa-res-11-1",
            title: "Python Docs: heapq — Heap Queue Algorithm",
            url: "https://docs.python.org/3/library/heapq.html",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "dsa-res-11-2",
            title: "GeeksforGeeks: Heap Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/heap-data-structure/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
      },
      {
        id: "dsa-topic-11-2",
        phaseId: "dsa-phase-11",
        title: "Two-Heaps, K-Way Merge & Greedy Scheduling",
        summary: "Streaming median, K-way sorted list merging, and event-driven CPU/team scheduling.",
        order: 2,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "dsa-subtopic-11-2-1",
            title: "Two-Heaps Streaming Median",
            order: 1,
            summary: "Balancing lower max-heap and upper min-heap.",
          },
          {
            id: "dsa-subtopic-11-2-2",
            title: "K-Way Merge & Sort + Heap Scheduling",
            order: 2,
            summary: "Tuple tie-breakers, running max tracking, and greedy event queues.",
          },
        ],
        resources: [
          {
            id: "dsa-res-11-3",
            title: "MIT 6.006 Lecture 8: Binary Heaps",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec8/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
    ],
    problemIds: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110],
    resources: [
      {
        id: "dsa-res-11-phase-1",
        title: "Python Docs: heapq — Heap Queue Algorithm",
        url: "https://docs.python.org/3/library/heapq.html",
        kind: "python_docs",
        source: "Python 3 Docs",
      },
      {
        id: "dsa-res-11-phase-2",
        title: "MIT 6.006 Lecture 8: Binary Heaps",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec8/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "dsa-phase-12",
    order: 12,
    title: "Recursion & Backtracking",
    subtitle: "State-space decision trees, subsets/combinations/permutations, deduplication, and constraint pruning",
    summary:
      "Model exhaustive search as a decision tree using the Choose-Explore-Unchoose template, eliminate duplicate branches via sorting + sibling skipping, and prune grid/constraint searches (N-Queens, Sudoku).",
    estimatedWeeks: 2,
    visualizerId: "backtracking-tree",
    lesson: {
      id: "dsa-lesson-12",
      phaseId: "dsa-phase-12",
      title: "Decision Trees, Backtracking Templates & Constraint Pruning",
      visualizerId: "backtracking-tree",
      estimatedMinutes: 65,
      sections: {
        overview:
          "Backtracking is systematic depth-first search over an implicit state-space decision tree. At each node, you make a valid choice (`path.append(x)`), recurse into the reduced subproblem, and undo the choice (`path.pop()`) before trying the next sibling branch. Every backtracking problem reduces to three design choices: (1) What is the branching factor at each step (include/exclude vs iterate `start..n-1` vs `used[]` for permutations)? (2) How do we avoid duplicate results when input has duplicates (sort + `if i > start and nums[i] == nums[i - 1]: continue`)? (3) What constraints let us prune invalid subtrees early (remaining target < 0, column/diagonal sets, or bitmasks)?",
        prerequisites: [
          "Recursion fundamentals and call-stack unwinding",
          "Passing copies (`path[:]`) vs mutating shared lists by reference",
          "Sorting and set/bitmask membership checks in O(1)",
        ],
        whenToUse: [
          "Generating all subsets, combinations, permutations, or valid partitions",
          "Constraint satisfaction on grids or boards (Word Search, N-Queens, Sudoku Solver)",
          "Small input bounds (`n <= 15..20` for 2^n, `n <= 9..10` for n!)",
        ],
        whenNotToUse: [
          "You only need the *count* or *optimal value* and subproblems overlap (use Dynamic Programming — Phases 16-17)",
          "Input size `n` is large (e.g., `n >= 100`) where exponential branching will TLE",
        ],
        coreInvariants: [
          "Choose-Explore-Unchoose Symmetry: Any state mutated before `dfs(...)` (such as `path`, `used[i]`, `board[r][c]`, or constraint sets) must be restored identically right after `dfs(...)` returns.",
          "Snapshot on Leaf: Append `path.copy()` (or `list(path)`) to `res`, never `path` itself, because `path` is mutated during unwinding.",
          "Sibling Deduplication: In a sorted array, `if i > start and nums[i] == nums[i - 1]: continue` skips duplicate values at the *same* tree depth while still allowing duplicates across *different* depths.",
          "Pruning Before Recursion: Check `remaining < 0` or constraint conflicts before recursing to cut entire dead subtrees.",
        ],
        visualWalkthrough:
          "Dry run — Subsets II on sorted `nums = [1, 2, 2]`:\n" +
          "- `dfs(0, [])`: record `[]`.\n" +
          "  - `i=0 (1)`: choose `1` -> `dfs(1, [1])`: record `[1]`.\n" +
          "    - `i=1 (2)`: choose `2` -> `dfs(2, [1, 2])`: record `[1, 2]`.\n" +
          "      - `i=2 (2)`: choose `2` -> `dfs(3, [1, 2, 2])`: record `[1, 2, 2]`.\n" +
          "    - `i=2 (2)`: `i > 1 and nums[2] == nums[1]` -> SKIP duplicate sibling `[1, 2]`!\n" +
          "  - `i=1 (2)`: choose `2` -> `dfs(2, [2])`: record `[2]`.\n" +
          "    - `i=2 (2)`: choose `2` -> `dfs(3, [2, 2])`: record `[2, 2]`.\n" +
          "  - `i=2 (2)`: `i > 0 and nums[2] == nums[1]` -> SKIP duplicate sibling `[2]`!\n" +
          "Result: `[[], [1], [1, 2], [1, 2, 2], [2], [2, 2]]`.",
        pythonTemplate:
          "def subsets_with_dup(nums: list[int]) -> list[list[int]]:\n" +
          "    nums.sort()\n" +
          "    res: list[list[int]] = []\n" +
          "    path: list[int] = []\n" +
          "\n" +
          "    def backtrack(start: int) -> None:\n" +
          "        res.append(path.copy())\n" +
          "        for i in range(start, len(nums)):\n" +
          "            if i > start and nums[i] == nums[i - 1]:\n" +
          "                continue\n" +
          "            path.append(nums[i])\n" +
          "            backtrack(i + 1)\n" +
          "            path.pop()\n" +
          "\n" +
          "    backtrack(0)\n" +
          "    return res",
        templateAnnotations: [
          {
            line: "nums.sort()",
            explanation:
              "Groups identical elements adjacently so sibling duplicate checks work in O(1).",
          },
          {
            line: "res.append(path.copy())",
            explanation:
              "Snapshots the current combination; omitting `.copy()` causes all entries in `res` to become empty `[]` at the end.",
          },
          {
            line: "if i > start and nums[i] == nums[i - 1]: continue",
            explanation:
              "Allows the first occurrence of a value at depth `start`, but skips repeated choices at that same depth.",
          },
          {
            line: "backtrack(i + 1)",
            explanation:
              "Pass `i + 1` when each element can be used once; pass `i` when an element can be reused (Combination Sum).",
          },
          {
            line: "path.pop()",
            explanation:
              "Restores `path` to its exact pre-call state before advancing the `for` loop.",
          },
        ],
        complexityAnalysis: {
          time: "O(n * 2^n) subsets/combinations; O(n * n!) permutations",
          space: "O(n) auxiliary recursion + path space (excluding output)",
          explanation:
            "There are 2^n subsets (or n! permutations), and copying each result takes O(n). The recursion tree depth is bounded by `n` (or `target / min_candidate` in Combination Sum).",
        },
        variants: [
          {
            name: "Unbounded Reuse (`backtrack(i, rem - nums[i])`)",
            description:
              "Sort candidates and pass `i` (not `i + 1`) to allow unlimited reuse while preventing permutation duplicates.",
            exampleProblemId: 112,
          },
          {
            name: "Permutations (`used: list[bool]`)",
            description:
              "Loop `i` from `0` to `n - 1` skipping `used[i]` instead of using `start`.",
            exampleProblemId: 113,
          },
          {
            name: "Grid DFS with In-Place Marking",
            description:
              "Temporarily overwrite `board[r][c] = '#'` before exploring 4 neighbors, then restore the original character.",
            exampleProblemId: 117,
          },
          {
            name: "Constraint-Set / Bitmask Pruning (N-Queens & Sudoku)",
            description:
              "Track `cols`, `pos_diag (r + c)`, and `neg_diag (r - c)` in sets or bitmasks for O(1) conflict detection.",
            exampleProblemId: 119,
          },
        ],
        edgeCases: [
          "Empty input string in Letter Combinations of a Phone Number (must return `[]`, not `['']`)",
          "Target cannot be formed or candidate > remaining target (sort + `break` early)",
          "Single-cell board in Word Search (`1 x 1`)",
          "Duplicate-filled inputs like `[1, 1, 1, 1]` in Combination Sum II",
        ],
        commonMistakes: [
          {
            mistake: "Appending `path` instead of `path.copy()` to `res`.",
            fix: "Always copy (`path.copy()` or `path[:]`) because `path` is mutated by `.pop()`.",
          },
          {
            mistake: "Checking `i > 0` instead of `i > start` for sibling deduplication.",
            fix: "Use `i > start` so the first duplicate in a deeper level is still allowed.",
          },
          {
            mistake: "Forgetting to restore `board[r][c]` or `used[i]` on an early return in grid backtracking.",
            fix: "Always restore state after the recursive call (or use `try/finally` if returning early).",
          },
        ],
        interviewTips: [
          "Draw the first 2-3 levels of the decision tree before coding to verify branching and base cases.",
          "Explain the exact meaning of `start` (combinations) vs `used[]` (permutations).",
          "In N-Queens, highlight `r - c` and `r + c` diagonal invariants for O(1) safety checks.",
          "Self-assessment check: Can you convert Subsets -> Combination Sum -> Combination Sum II by changing 2 lines?",
        ],
        practiceBridge:
          "Problems 111-115 build the core subsets, combinations, permutations, and deduplication templates. Problem 116 applies Cartesian-product branching, 117-118 combine grid DFS and palindrome partitioning, and 119-120 showcase constraint-set and bitmask pruning on N-Queens and Sudoku.",
        summaryTakeaways: [
          "Follow Choose -> Explore -> Unchoose symmetrically on every shared mutable state.",
          "Always append `path.copy()`, never `path`.",
          "Sort + `if i > start and nums[i] == nums[i - 1]: continue` eliminates duplicate combinations.",
          "Prune early with `rem < 0`, `cols`/`diags` sets, or bitmasks to keep search fast.",
        ],
      },
    },
    topics: [
      {
        id: "dsa-topic-12-1",
        phaseId: "dsa-phase-12",
        title: "Subsets, Combinations & Permutations",
        summary: "Include/exclude vs start-index vs used[] trees and sorted sibling deduplication.",
        order: 1,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "dsa-subtopic-12-1-1",
            title: "Choose-Explore-Unchoose & State Snapshots",
            order: 1,
            summary: "Subsets, Combination Sum, and Permutations decision trees.",
          },
          {
            id: "dsa-subtopic-12-1-2",
            title: "Sibling Deduplication (Subsets II & Combination Sum II)",
            order: 2,
            summary: "Sorting + `i > start` pruning to prevent duplicate outputs.",
          },
        ],
        resources: [
          {
            id: "dsa-res-12-1",
            title: "Python Docs: itertools.permutations",
            url: "https://docs.python.org/3/library/itertools.html#itertools.permutations",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "dsa-res-12-2",
            title: "Python Docs: itertools.combinations",
            url: "https://docs.python.org/3/library/itertools.html#itertools.combinations",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
        ],
      },
      {
        id: "dsa-topic-12-2",
        phaseId: "dsa-phase-12",
        title: "Grid Search & Constraint Pruning",
        summary: "In-place grid DFS, palindrome partitioning, N-Queens diagonals, and Sudoku bitmasks.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "dsa-subtopic-12-2-1",
            title: "Grid Backtracking & String Partitioning",
            order: 1,
            summary: "Word Search in-place marking and Palindrome Partitioning.",
          },
          {
            id: "dsa-subtopic-12-2-2",
            title: "Constraint Sets & Bitmasks (N-Queens & Sudoku)",
            order: 2,
            summary: "O(1) conflict checking with column/diagonal sets and 9-bit masks.",
          },
        ],
        resources: [
          {
            id: "dsa-res-12-3",
            title: "GeeksforGeeks: Backtracking Algorithms",
            url: "https://www.geeksforgeeks.org/dsa/backtracking-algorithms/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "dsa-res-12-4",
            title: "NeetCode: DSA for Beginners",
            url: "https://neetcode.io/courses/dsa-for-beginners/0",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
      },
    ],
    problemIds: [111, 112, 113, 114, 115, 116, 117, 118, 119, 120],
    resources: [
      {
        id: "dsa-res-12-phase-1",
        title: "GeeksforGeeks: Backtracking Algorithms",
        url: "https://www.geeksforgeeks.org/dsa/backtracking-algorithms/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "dsa-res-12-phase-2",
        title: "Python Docs: itertools.combinations",
        url: "https://docs.python.org/3/library/itertools.html#itertools.combinations",
        kind: "python_docs",
        source: "Python 3 Docs",
      },
    ],
  },
];

export const dsaProblems61To120: DSAProblem[] = [
  // Phase 7 (61-70): Stacks, Queues & Monotonic Stack
  {
    id: 61,
    slug: "valid-parentheses",
    title: "Valid Parentheses",
    phaseOrder: 7,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/valid-parentheses/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Stack Matching",
    subPattern: "Delimiter Matching",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Push opening brackets onto a stack; on a closing bracket, check the top of the stack.",
      "Use a hash map from closing bracket to its expected opening bracket.",
    ],
    keyInsight: "The most recently opened unmatched bracket must be closed first (LIFO).",
    approachSteps: [
      "Initialize an empty stack and a closing-to-opening bracket map.",
      "For each character: if it is an opener, push it; otherwise check that the stack is non-empty and `stack.pop() == pairs[ch]`.",
      "Return `len(stack) == 0` after the loop.",
    ],
    relatedProblemIds: [62, 63],
    resources: [
      {
        id: "dsa-prob-61-lc",
        title: "LeetCode 20: Valid Parentheses",
        url: "https://leetcode.com/problems/valid-parentheses/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 62,
    slug: "min-stack",
    title: "Min Stack",
    phaseOrder: 7,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/min-stack/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Auxiliary Min Stack",
    subPattern: "State-Tracking Stack",
    optimalTime: "O(1) per op",
    optimalSpace: "O(n)",
    hints: [
      "Store `(val, current_min)` on each stack frame or maintain a parallel `min_stack`.",
      "When pushing `val`, the new minimum is `min(val, current_min)`.",
    ],
    keyInsight: "Each stack depth has a fixed prefix minimum that never changes until that frame is popped.",
    approachSteps: [
      "Maintain a list of `(val, min_so_far)` pairs (or two synchronized lists).",
      "On `push(val)`, compute `new_min = val if not stack else min(val, stack[-1][1])` and append `(val, new_min)`.",
      "On `pop`, `top`, and `getMin`, read or pop from `stack[-1]` in O(1).",
    ],
    relatedProblemIds: [61, 69],
    resources: [
      {
        id: "dsa-prob-62-lc",
        title: "LeetCode 155: Min Stack",
        url: "https://leetcode.com/problems/min-stack/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 63,
    slug: "evaluate-reverse-polish-notation",
    title: "Evaluate Reverse Polish Notation",
    phaseOrder: 7,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/evaluate-reverse-polish-notation/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Expression Stack",
    subPattern: "Postfix Evaluation",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Pop two operands when you see an operator: the second pop is the left operand (`a`), the first pop is the right operand (`b`).",
      "In Python, `int(a / b)` truncates toward zero, whereas `a // b` floors toward negative infinity.",
    ],
    keyInsight: "Postfix expressions eliminate parentheses because every operator immediately consumes the two most recent stack values.",
    approachSteps: [
      "Iterate through `tokens`.",
      "If token is an operator (`+`, `-`, `*`, `/`), pop `b = stack.pop()` then `a = stack.pop()`, apply the op (using `int(a / b)` for division), and push the result.",
      "Otherwise push `int(token)`. Return `stack[0]`.",
    ],
    relatedProblemIds: [61, 64],
    resources: [
      {
        id: "dsa-prob-63-lc",
        title: "LeetCode 150: Evaluate Reverse Polish Notation",
        url: "https://leetcode.com/problems/evaluate-reverse-polish-notation/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 64,
    slug: "daily-temperatures",
    title: "Daily Temperatures",
    phaseOrder: 7,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/daily-temperatures/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Monotonic Decreasing Stack",
    subPattern: "Next Greater Distance",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Store indices of unresolved days on a stack in decreasing order of temperature.",
      "When today's temperature is warmer than `temperatures[stack[-1]]`, pop and record `i - prev_idx`.",
    ],
    keyInsight: "A warmer day resolves all colder days waiting on the stack in amortized O(1) per day.",
    approachSteps: [
      "Initialize `ans = [0] * n` and an empty `stack` of indices.",
      "For each `(i, temp)`: while `stack` is non-empty and `temperatures[stack[-1]] < temp`, pop `prev` and set `ans[prev] = i - prev`.",
      "Push `i` onto `stack` and return `ans`.",
    ],
    relatedProblemIds: [65, 66, 69],
    resources: [
      {
        id: "dsa-prob-64-lc",
        title: "LeetCode 739: Daily Temperatures",
        url: "https://leetcode.com/problems/daily-temperatures/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 65,
    slug: "next-greater-element-i",
    title: "Next Greater Element I",
    phaseOrder: 7,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/next-greater-element-i/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Monotonic Stack + Map",
    subPattern: "Next Greater Lookup",
    optimalTime: "O(m + n)",
    optimalSpace: "O(n)",
    hints: [
      "Precompute the next greater value for every element in `nums2` using a monotonic decreasing stack.",
      "Store mappings `val -> next_greater` in a dictionary, then answer `nums1` queries in O(1) each.",
    ],
    keyInsight: "Since all elements are unique, a single monotonic stack pass over `nums2` populates a lookup map for `nums1`.",
    approachSteps: [
      "Scan `nums2` with a monotonic decreasing stack of values.",
      "Whenever `x > stack[-1]`, pop `val` and record `next_greater[val] = x`.",
      "Map each `q` in `nums1` to `next_greater.get(q, -1)`.",
    ],
    relatedProblemIds: [64, 66],
    resources: [
      {
        id: "dsa-prob-65-lc",
        title: "LeetCode 496: Next Greater Element I",
        url: "https://leetcode.com/problems/next-greater-element-i/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 66,
    slug: "next-greater-element-ii",
    title: "Next Greater Element II",
    phaseOrder: 7,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/next-greater-element-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Circular Monotonic Stack",
    subPattern: "2N Wraparound Scan",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Simulate circularity by iterating `i` from `0` to `2 * n - 1` using `nums[i % n]`.",
      "Only push `i` onto the stack during the first pass (`i < n`).",
    ],
    keyInsight: "Two passes over the array allow every element to see all elements wrapping around to its left.",
    approachSteps: [
      "Initialize `ans = [-1] * n` and `stack = []`.",
      "Loop `i` in `range(2 * n)`: let `val = nums[i % n]`. While `stack` and `nums[stack[-1]] < val`, pop `idx` and set `ans[idx] = val`.",
      "If `i < n`, push `i` onto `stack`. Return `ans`.",
    ],
    relatedProblemIds: [64, 65],
    resources: [
      {
        id: "dsa-prob-66-lc",
        title: "LeetCode 503: Next Greater Element II",
        url: "https://leetcode.com/problems/next-greater-element-ii/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 67,
    slug: "largest-rectangle-in-histogram",
    title: "Largest Rectangle in Histogram",
    phaseOrder: 7,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Monotonic Increasing Stack",
    subPattern: "Left & Right Smaller Boundaries",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "A bar of height `h` can extend left and right until it hits a strictly shorter bar.",
      "Use a monotonic increasing stack of indices; when `heights[i] < heights[stack[-1]]`, pop `mid` and compute width `i - left_bound - 1`.",
    ],
    keyInsight: "Popping a taller bar reveals both its right smaller boundary (`i`) and its left smaller boundary (the new `stack[-1]`).",
    approachSteps: [
      "Iterate `i` from `0` to `n`, treating `cur_h = 0 if i == n else heights[i]` as a trailing sentinel.",
      "While `stack` and `heights[stack[-1]] > cur_h`, pop `mid = stack.pop()`, set `left = stack[-1] if stack else -1`, and update `best = max(best, heights[mid] * (i - left - 1))`.",
      "Push `i` and return `best`.",
    ],
    relatedProblemIds: [64, 68, 70],
    resources: [
      {
        id: "dsa-prob-67-lc",
        title: "LeetCode 84: Largest Rectangle in Histogram",
        url: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 68,
    slug: "car-fleet",
    title: "Car Fleet",
    phaseOrder: 7,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/car-fleet/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Monotonic Stack",
    subPattern: "Arrival Time Merging",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Sort cars by starting position descending (closest to `target` first).",
      "Compute each car's arrival time `(target - pos) / speed`; if a trailing car arrives <= the fleet ahead, it merges into that fleet.",
    ],
    keyInsight: "A faster car behind a slower car cannot pass it, so fleets are strictly determined by arrival times from front to back.",
    approachSteps: [
      "Pair `(position[i], speed[i])` and sort descending by position.",
      "Maintain a stack of fleet arrival times (or just `slowest_time`).",
      "For each car, compute `t = (target - pos) / speed`. If `not stack` or `t > stack[-1]`, push `t`. Return `len(stack)`.",
    ],
    relatedProblemIds: [64, 67],
    resources: [
      {
        id: "dsa-prob-68-lc",
        title: "LeetCode 853: Car Fleet",
        url: "https://leetcode.com/problems/car-fleet/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 69,
    slug: "online-stock-span",
    title: "Online Stock Span",
    phaseOrder: 7,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/online-stock-span/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Monotonic Decreasing Stack",
    subPattern: "Compressed Span Stack",
    optimalTime: "O(1) amortized",
    optimalSpace: "O(n)",
    hints: [
      "Store `(price, span)` pairs on a monotonic decreasing stack.",
      "When a new `price >= stack[-1][0]`, pop and accumulate its `span` into today's span.",
    ],
    keyInsight: "Each popped price transfers its entire consecutive span, so future days never re-scan already-absorbed days.",
    approachSteps: [
      "Initialize `self.stack = []` storing `(price, span)`.",
      "In `next(price)`: start `span = 1`.",
      "While `self.stack and self.stack[-1][0] <= price`, pop `(_, prev_span)` and add `prev_span` to `span`. Push `(price, span)` and return `span`.",
    ],
    relatedProblemIds: [62, 64],
    resources: [
      {
        id: "dsa-prob-69-lc",
        title: "LeetCode 901: Online Stock Span",
        url: "https://leetcode.com/problems/online-stock-span/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 70,
    slug: "remove-k-digits",
    title: "Remove K Digits",
    phaseOrder: 7,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/remove-k-digits/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Monotonic Stack",
    subPattern: "Lexicographical Digit Pruning",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "To minimize a number, remove a larger digit on the left whenever a smaller digit follows it.",
      "If removals `k` remain after the pass, pop from the right end (`stack[:-k]`), then strip leading `'0'`s.",
    ],
    keyInsight: "Earlier digits carry exponentially higher place value, so greedily popping peaks from left to right is optimal.",
    approachSteps: [
      "Maintain a monotonic non-decreasing stack of digit characters.",
      "For each digit `d`: while `k > 0 and stack and stack[-1] > d`, pop and decrement `k`. Push `d`.",
      "Trim remaining `k` digits from the tail if `k > 0`, strip leading `'0'`, and return `'0'` if empty.",
    ],
    relatedProblemIds: [67, 68],
    resources: [
      {
        id: "dsa-prob-70-lc",
        title: "LeetCode 402: Remove K Digits",
        url: "https://leetcode.com/problems/remove-k-digits/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },

  // Phase 8 (71-80): Linked Lists
  {
    id: 71,
    slug: "reverse-linked-list",
    title: "Reverse Linked List",
    phaseOrder: 8,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/reverse-linked-list/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Iterative Pointer Reversal",
    subPattern: "Three-Pointer Rewiring",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Track `prev = None` and `curr = head`.",
      "Save `nxt = curr.next` before setting `curr.next = prev`.",
    ],
    keyInsight: "Reversing a singly linked list in-place requires saving the next pointer before flipping the current link.",
    approachSteps: [
      "Set `prev = None` and `curr = head`.",
      "While `curr`: save `nxt = curr.next`, set `curr.next = prev`, advance `prev = curr` and `curr = nxt`.",
      "Return `prev`.",
    ],
    relatedProblemIds: [77, 80],
    resources: [
      {
        id: "dsa-prob-71-lc",
        title: "LeetCode 206: Reverse Linked List",
        url: "https://leetcode.com/problems/reverse-linked-list/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 72,
    slug: "merge-two-sorted-lists",
    title: "Merge Two Sorted Lists",
    phaseOrder: 8,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/merge-two-sorted-lists/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Dummy Head Merge",
    subPattern: "Two-List Splicing",
    optimalTime: "O(m + n)",
    optimalSpace: "O(1)",
    hints: [
      "Create `dummy = ListNode()` and a `tail` pointer.",
      "Attach the smaller of `list1` and `list2`, then attach whichever list remains non-empty.",
    ],
    keyInsight: "A dummy sentinel node eliminates empty-list and first-node initialization branches.",
    approachSteps: [
      "Initialize `dummy = ListNode()` and `tail = dummy`.",
      "While `list1 and list2`: attach the smaller node to `tail.next`, advance that list and `tail`.",
      "Attach `tail.next = list1 or list2` and return `dummy.next`.",
    ],
    relatedProblemIds: [77, 107],
    resources: [
      {
        id: "dsa-prob-72-lc",
        title: "LeetCode 21: Merge Two Sorted Lists",
        url: "https://leetcode.com/problems/merge-two-sorted-lists/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 73,
    slug: "linked-list-cycle",
    title: "Linked List Cycle",
    phaseOrder: 8,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/linked-list-cycle/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Floyd's Fast/Slow Pointers",
    subPattern: "Cycle Detection",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Advance `slow` by 1 step and `fast` by 2 steps.",
      "Compare node identity (`slow is fast`), not values.",
    ],
    keyInsight: "In a cycle, the relative speed of `fast` over `slow` is 1 node per step, guaranteeing they collide.",
    approachSteps: [
      "Set `slow = fast = head`.",
      "While `fast and fast.next`: advance `slow = slow.next` and `fast = fast.next.next`.",
      "If `slow is fast`, return `True`; if loop exits, return `False`.",
    ],
    relatedProblemIds: [74, 75],
    resources: [
      {
        id: "dsa-prob-73-lc",
        title: "LeetCode 141: Linked List Cycle",
        url: "https://leetcode.com/problems/linked-list-cycle/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 74,
    slug: "linked-list-cycle-ii",
    title: "Linked List Cycle II",
    phaseOrder: 8,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/linked-list-cycle-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Floyd's Cycle Entry",
    subPattern: "Two-Phase Tortoise & Hare",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "First detect a meeting point using `slow` (1 step) and `fast` (2 steps).",
      "Reset one pointer to `head` and advance both by 1 step until they meet.",
    ],
    keyInsight: "The distance from `head` to the cycle entry equals the remaining distance from the meeting point to the entry modulo cycle length.",
    approachSteps: [
      "Run Floyd's cycle detection until `slow is fast` (or return `None` if `fast` hits `None`).",
      "Reset `entry = head`.",
      "While `entry is not slow`, advance both by 1 step; return `entry`.",
    ],
    relatedProblemIds: [73, 75],
    resources: [
      {
        id: "dsa-prob-74-lc",
        title: "LeetCode 142: Linked List Cycle II",
        url: "https://leetcode.com/problems/linked-list-cycle-ii/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 75,
    slug: "middle-of-the-linked-list",
    title: "Middle of the Linked List",
    phaseOrder: 8,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/middle-of-the-linked-list/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Fast & Slow Pointers",
    subPattern: "Midpoint Discovery",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "When `fast` moves twice as fast as `slow`, `slow` is at the midpoint when `fast` reaches the end.",
      "Starting both at `head` with `while fast and fast.next` yields the second middle node on even-length lists.",
    ],
    keyInsight: "A 2:1 speed ratio locates the midpoint in a single pass without counting nodes first.",
    approachSteps: [
      "Initialize `slow = fast = head`.",
      "While `fast and fast.next`: advance `slow = slow.next` and `fast = fast.next.next`.",
      "Return `slow`.",
    ],
    relatedProblemIds: [73, 77],
    resources: [
      {
        id: "dsa-prob-75-lc",
        title: "LeetCode 876: Middle of the Linked List",
        url: "https://leetcode.com/problems/middle-of-the-linked-list/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 76,
    slug: "remove-nth-node-from-end-of-list",
    title: "Remove Nth Node From End of List",
    phaseOrder: 8,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/remove-nth-node-from-end-of-list/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Gap-N Two Pointers",
    subPattern: "Dummy + Fixed Offset",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Use `dummy = ListNode(0, head)` so removing the head works identically.",
      "Advance `fast` by `n + 1` steps from `dummy`, then move `slow` and `fast` together.",
    ],
    keyInsight: "Maintaining an `n + 1` gap places `slow` directly before the node to unlink when `fast` hits `None`.",
    approachSteps: [
      "Create `dummy = ListNode(0, head)` and set `slow = fast = dummy`.",
      "Advance `fast` `n + 1` times.",
      "Advance both `slow` and `fast` until `fast` is `None`, then set `slow.next = slow.next.next` and return `dummy.next`.",
    ],
    relatedProblemIds: [72, 75],
    resources: [
      {
        id: "dsa-prob-76-lc",
        title: "LeetCode 19: Remove Nth Node From End of List",
        url: "https://leetcode.com/problems/remove-nth-node-from-end-of-list/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 77,
    slug: "reorder-list",
    title: "Reorder List",
    phaseOrder: 8,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/reorder-list/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Midpoint + Reverse + Merge",
    subPattern: "Composite Pointer Rewiring",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Find the midpoint with fast/slow pointers and sever the link `slow.next = None`.",
      "Reverse the second half, then weave the two halves together alternately.",
    ],
    keyInsight: "Reorder List composes three fundamental O(1)-space primitives: midpoint split, reversal, and alternating merge.",
    approachSteps: [
      "Find the end of the first half (`slow` when `fast` stops with `while fast.next and fast.next.next`).",
      "Reverse `second = slow.next`, and set `slow.next = None`.",
      "Interleave `first` and `second` node by node until `second` is exhausted.",
    ],
    relatedProblemIds: [71, 72, 75],
    resources: [
      {
        id: "dsa-prob-77-lc",
        title: "LeetCode 143: Reorder List",
        url: "https://leetcode.com/problems/reorder-list/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 78,
    slug: "add-two-numbers",
    title: "Add Two Numbers",
    phaseOrder: 8,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/add-two-numbers/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Carry Simulation",
    subPattern: "Digit-by-Digit Dummy List",
    optimalTime: "O(max(m, n))",
    optimalSpace: "O(max(m, n))",
    hints: [
      "Lists are already in least-significant-digit-first order.",
      "Loop `while l1 or l2 or carry:` so trailing carry digits are never forgotten.",
    ],
    keyInsight: "Iterating while any input or carry remains handles unequal lengths and final carry-out uniformly.",
    approachSteps: [
      "Initialize `dummy = ListNode()`, `tail = dummy`, and `carry = 0`.",
      "While `l1 or l2 or carry`: sum present node values plus `carry`, set `carry, digit = divmod(total, 10)`.",
      "Append `ListNode(digit)` to `tail`, advance pointers, and return `dummy.next`.",
    ],
    relatedProblemIds: [72],
    resources: [
      {
        id: "dsa-prob-78-lc",
        title: "LeetCode 2: Add Two Numbers",
        url: "https://leetcode.com/problems/add-two-numbers/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 79,
    slug: "copy-list-with-random-pointer",
    title: "Copy List with Random Pointer",
    phaseOrder: 8,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/copy-list-with-random-pointer/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Interleaved Cloning",
    subPattern: "Three-Pass O(1) Aux Space",
    optimalTime: "O(n)",
    optimalSpace: "O(1) aux (O(n) hash map)",
    hints: [
      "Hash map approach: map `old_node -> new_node` in pass 1, then wire `next` and `random` in pass 2.",
      "O(1) aux approach: insert each clone right after its original (`A -> A' -> B -> B'`), wire `A'.random = A.random.next`, then unweave.",
    ],
    keyInsight: "Interleaving clones adjacent to originals encodes the `old -> new` mapping directly in `.next` pointers.",
    approachSteps: [
      "Pass 1: For each `curr`, create `copy = Node(curr.val, curr.next)` and set `curr.next = copy`.",
      "Pass 2: For each original `curr`, if `curr.random`, set `curr.next.random = curr.random.next`.",
      "Pass 3: Unweave original and cloned lists into separate `.next` chains and return the cloned head.",
    ],
    relatedProblemIds: [71, 124],
    resources: [
      {
        id: "dsa-prob-79-lc",
        title: "LeetCode 138: Copy List with Random Pointer",
        url: "https://leetcode.com/problems/copy-list-with-random-pointer/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 80,
    slug: "reverse-nodes-in-k-group",
    title: "Reverse Nodes in k-Group",
    phaseOrder: 8,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/reverse-nodes-in-k-group/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "In-Place K-Group Reversal",
    subPattern: "Lookahead + Boundary Rewire",
    optimalTime: "O(n)",
    optimalSpace: "O(1) iterative",
    hints: [
      "Use `dummy = ListNode(0, head)` and `group_prev = dummy`.",
      "Check if `k` nodes remain before reversing; if fewer than `k` remain, stop.",
    ],
    keyInsight: "Looking ahead `k` steps before reversing lets us reverse the group directly into `group_next` and reconnect `group_prev`.",
    approachSteps: [
      "Initialize `dummy = ListNode(0, head)` and `group_prev = dummy`.",
      "Find `kth` node starting from `group_prev`; if `None`, break. Save `group_next = kth.next`.",
      "Reverse nodes from `group_prev.next` up to `kth` with `prev = group_next`, then reconnect `group_prev.next = kth` and advance `group_prev` to the old group head.",
    ],
    relatedProblemIds: [71, 77],
    resources: [
      {
        id: "dsa-prob-80-lc",
        title: "LeetCode 25: Reverse Nodes in k-Group",
        url: "https://leetcode.com/problems/reverse-nodes-in-k-group/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },

  // Phase 9 (81-90): Binary Trees
  {
    id: 81,
    slug: "invert-binary-tree",
    title: "Invert Binary Tree",
    phaseOrder: 9,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/invert-binary-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Tree DFS / BFS",
    subPattern: "Preorder / BFS Child Swap",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "Swap `node.left` and `node.right` at every node.",
      "Works identically in recursive DFS, iterative stack DFS, or BFS.",
    ],
    keyInsight: "Mirroring a binary tree is a local child-pointer swap applied to every node.",
    approachSteps: [
      "If `root is None`, return `None`.",
      "Swap `root.left, root.right = root.right, root.left`.",
      "Recurse on `root.left` and `root.right` (or push to stack/queue) and return `root`.",
    ],
    relatedProblemIds: [82, 83],
    resources: [
      {
        id: "dsa-prob-81-lc",
        title: "LeetCode 226: Invert Binary Tree",
        url: "https://leetcode.com/problems/invert-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 82,
    slug: "maximum-depth-of-binary-tree",
    title: "Maximum Depth of Binary Tree",
    phaseOrder: 9,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/maximum-depth-of-binary-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Post-Order DFS",
    subPattern: "Bottom-Up Height",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "Base case: `None` has depth `0`.",
      "Depth of `node` is `1 + max(depth(left), depth(right))`.",
    ],
    keyInsight: "Tree height is defined recursively as 1 plus the taller of its two subtrees.",
    approachSteps: [
      "If `not root`: return `0`.",
      "Recursively compute `left_d = maxDepth(root.left)` and `right_d = maxDepth(root.right)`.",
      "Return `1 + max(left_d, right_d)`.",
    ],
    relatedProblemIds: [86, 87],
    resources: [
      {
        id: "dsa-prob-82-lc",
        title: "LeetCode 104: Maximum Depth of Binary Tree",
        url: "https://leetcode.com/problems/maximum-depth-of-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 83,
    slug: "same-tree",
    title: "Same Tree",
    phaseOrder: 9,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/same-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Simultaneous Tree DFS",
    subPattern: "Dual-Pointer Lockstep DFS",
    optimalTime: "O(min(m, n))",
    optimalSpace: "O(h)",
    hints: [
      "Check both `None` -> `True`, one `None` -> `False`, unequal `.val` -> `False`.",
      "Recurse on `(p.left, q.left)` and `(p.right, q.right)`.",
    ],
    keyInsight: "Lockstep DFS short-circuits at the very first structural or value mismatch.",
    approachSteps: [
      "If `not p and not q`: return `True`.",
      "If `not p or not q or p.val != q.val`: return `False`.",
      "Return `isSameTree(p.left, q.left) and isSameTree(p.right, q.right)`.",
    ],
    relatedProblemIds: [84],
    resources: [
      {
        id: "dsa-prob-83-lc",
        title: "LeetCode 100: Same Tree",
        url: "https://leetcode.com/problems/same-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 84,
    slug: "subtree-of-another-tree",
    title: "Subtree of Another Tree",
    phaseOrder: 9,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/subtree-of-another-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Serialization + KMP / DFS",
    subPattern: "Tree Matching",
    optimalTime: "O(m + n) (KMP/Merkle; O(m*n) DFS)",
    optimalSpace: "O(m + n) (O(h_m + h_n) DFS)",
    hints: [
      "DFS baseline: at each node of `root`, check `isSameTree(node, subRoot)`.",
      "Linear-time optimization: serialize both trees with explicit `#` null markers and leading `,` delimiters, then search substring.",
    ],
    keyInsight: "Explicit null markers make preorder serialization unique, turning subtree matching into substring matching.",
    approachSteps: [
      "Option A (DFS): Return `True` if `isSameTree(root, subRoot)` or `isSubtree(root.left, subRoot)` or `isSubtree(root.right, subRoot)`.",
      "Option B (O(m + n)): Serialize `root` and `subRoot` with `,val` and `,#` tokens, then run KMP/substring search.",
    ],
    relatedProblemIds: [83, 100],
    resources: [
      {
        id: "dsa-prob-84-lc",
        title: "LeetCode 572: Subtree of Another Tree",
        url: "https://leetcode.com/problems/subtree-of-another-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 85,
    slug: "binary-tree-level-order-traversal",
    title: "Binary Tree Level Order Traversal",
    phaseOrder: 9,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/binary-tree-level-order-traversal/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "BFS Queue",
    subPattern: "Level-Size Snapshot",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Use `collections.deque([root])` when `root` is non-null.",
      "At each iteration, loop `for _ in range(len(q)):` to group exactly one depth level.",
    ],
    keyInsight: "Snapshotting `len(q)` before popping separates consecutive tree depths cleanly.",
    approachSteps: [
      "Return `[]` if `not root`. Initialize `q = deque([root])` and `res = []`.",
      "While `q`: create `level = []`, iterate `len(q)` times popping `node = q.popleft()`, append `node.val`, and enqueue non-null children.",
      "Append `level` to `res` and return `res`.",
    ],
    relatedProblemIds: [89, 100],
    resources: [
      {
        id: "dsa-prob-85-lc",
        title: "LeetCode 102: Binary Tree Level Order Traversal",
        url: "https://leetcode.com/problems/binary-tree-level-order-traversal/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 86,
    slug: "diameter-of-binary-tree",
    title: "Diameter of Binary Tree",
    phaseOrder: 9,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/diameter-of-binary-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Bottom-Up Tree DFS",
    subPattern: "Postorder Height + Global Max",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "The longest path through `node` has edge length `left_height + right_height`.",
      "Return `1 + max(left_height, right_height)` to the parent while updating `best` globally.",
    ],
    keyInsight: "Every path has a unique highest node (LCA); computing `lh + rh` at each node in postorder finds the global diameter in one pass.",
    approachSteps: [
      "Initialize `best = 0`.",
      "In `height(node)`: return `0` if `None`; compute `lh = height(node.left)`, `rh = height(node.right)`; update `best = max(best, lh + rh)`; return `1 + max(lh, rh)`.",
      "Call `height(root)` and return `best`.",
    ],
    relatedProblemIds: [82, 87, 90],
    resources: [
      {
        id: "dsa-prob-86-lc",
        title: "LeetCode 543: Diameter of Binary Tree",
        url: "https://leetcode.com/problems/diameter-of-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 87,
    slug: "balanced-binary-tree",
    title: "Balanced Binary Tree",
    phaseOrder: 9,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/balanced-binary-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Bottom-Up Height Check",
    subPattern: "Sentinel -1 Early Exit",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "Avoid calling `height()` separately at every node (which is O(n^2)).",
      "Return `-1` as soon as a subtree is unbalanced so the failure propagates up immediately.",
    ],
    keyInsight: "Using `-1` as an unbalanced sentinel merges height computation and balance validation into a single O(n) postorder pass.",
    approachSteps: [
      "Define `check(node)`: return `0` if `not node`.",
      "Compute `lh = check(node.left)` (if `-1`, return `-1`) and `rh = check(node.right)` (if `-1`, return `-1`).",
      "If `abs(lh - rh) > 1`, return `-1`; otherwise return `1 + max(lh, rh)`. Return `check(root) != -1`.",
    ],
    relatedProblemIds: [82, 86],
    resources: [
      {
        id: "dsa-prob-87-lc",
        title: "LeetCode 110: Balanced Binary Tree",
        url: "https://leetcode.com/problems/balanced-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 88,
    slug: "lowest-common-ancestor-of-a-binary-tree",
    title: "Lowest Common Ancestor of a Binary Tree",
    phaseOrder: 9,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Post-Order Tree DFS",
    subPattern: "Subtree Presence Bubble-Up",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "If `root` is `None`, `p`, or `q`, return `root` immediately.",
      "If both `left` and `right` recursive calls return non-null, `root` is the LCA.",
    ],
    keyInsight: "The first node in postorder where `p` and `q` return from different branches (or one equals `root`) is their LCA.",
    approachSteps: [
      "Base case: `if not root or root is p or root is q: return root`.",
      "Recurse `left = lowestCommonAncestor(root.left, p, q)` and `right = lowestCommonAncestor(root.right, p, q)`.",
      "If `left and right`: return `root`; else return `left or right`.",
    ],
    relatedProblemIds: [95],
    resources: [
      {
        id: "dsa-prob-88-lc",
        title: "LeetCode 236: Lowest Common Ancestor of a Binary Tree",
        url: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 89,
    slug: "binary-tree-right-side-view",
    title: "Binary Tree Right Side View",
    phaseOrder: 9,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/binary-tree-right-side-view/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "BFS / Reverse Pre-Order DFS",
    subPattern: "Per-Depth Rightmost Node",
    optimalTime: "O(n)",
    optimalSpace: "O(n) BFS / O(h) DFS",
    hints: [
      "BFS: take the last node popped in each level.",
      "DFS: visit `Root -> Right -> Left` and append `node.val` the first time `depth == len(res)`.",
    ],
    keyInsight: "Visiting right children before left children in DFS guarantees the first node seen at each depth is the rightmost one.",
    approachSteps: [
      "BFS: run level-order traversal and append the last element of each level.",
      "Or DFS: `def dfs(node, depth):` if `depth == len(res): res.append(node.val)`, then recurse `node.right` before `node.left`.",
    ],
    relatedProblemIds: [85],
    resources: [
      {
        id: "dsa-prob-89-lc",
        title: "LeetCode 199: Binary Tree Right Side View",
        url: "https://leetcode.com/problems/binary-tree-right-side-view/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 90,
    slug: "binary-tree-maximum-path-sum",
    title: "Binary Tree Maximum Path Sum",
    phaseOrder: 9,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/binary-tree-maximum-path-sum/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Bottom-Up Tree DP",
    subPattern: "Fork Update vs Single-Branch Return",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "Initialize `best = float('-inf')` so all-negative trees work.",
      "Clamp negative child gains to `0` (`max(0, dfs(child))`).",
    ],
    keyInsight: "A path can arch through `node` (`node.val + left_gain + right_gain`), but only one branch (`node.val + max(left_gain, right_gain)`) can extend upward to `node`'s parent.",
    approachSteps: [
      "Initialize `best = float('-inf')`.",
      "In `gain(node)`: return `0` if `not node`. Compute `lg = max(0, gain(node.left))` and `rg = max(0, gain(node.right))`.",
      "Update `best = max(best, node.val + lg + rg)` and return `node.val + max(lg, rg)`.",
    ],
    relatedProblemIds: [86],
    resources: [
      {
        id: "dsa-prob-90-lc",
        title: "LeetCode 124: Binary Tree Maximum Path Sum",
        url: "https://leetcode.com/problems/binary-tree-maximum-path-sum/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },

  // Phase 10 (91-100): Binary Search Trees
  {
    id: 91,
    slug: "search-in-a-binary-search-tree",
    title: "Search in a Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/search-in-a-binary-search-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Iterative BST Search",
    subPattern: "Ordered Pruning",
    optimalTime: "O(h)",
    optimalSpace: "O(1)",
    hints: [
      "Loop `while root and root.val != val:`.",
      "Move `root.left` if `val < root.val`, else `root.right`.",
    ],
    keyInsight: "BST ordering eliminates half of the remaining tree at every step in O(1) space.",
    approachSteps: [
      "Start `curr = root`.",
      "While `curr and curr.val != val`: set `curr = curr.left if val < curr.val else curr.right`.",
      "Return `curr`.",
    ],
    relatedProblemIds: [92, 95],
    resources: [
      {
        id: "dsa-prob-91-lc",
        title: "LeetCode 700: Search in a Binary Search Tree",
        url: "https://leetcode.com/problems/search-in-a-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 92,
    slug: "insert-into-a-binary-search-tree",
    title: "Insert into a Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/insert-into-a-binary-search-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Iterative BST Insertion",
    subPattern: "Leaf Attachment",
    optimalTime: "O(h)",
    optimalSpace: "O(1)",
    hints: [
      "If `root is None`, return `TreeNode(val)`.",
      "Walk down until the target child slot (`left` or `right`) is `None`, attach `TreeNode(val)`, and return `root`.",
    ],
    keyInsight: "New keys always insert cleanly at an empty leaf slot without disturbing existing nodes.",
    approachSteps: [
      "If `not root`: return `TreeNode(val)`.",
      "Walk `curr = root`; if `val < curr.val`: go left or attach `curr.left = TreeNode(val)` and break; else go right or attach `curr.right = TreeNode(val)` and break.",
      "Return `root`.",
    ],
    relatedProblemIds: [91, 96],
    resources: [
      {
        id: "dsa-prob-92-lc",
        title: "LeetCode 701: Insert into a Binary Search Tree",
        url: "https://leetcode.com/problems/insert-into-a-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 93,
    slug: "validate-binary-search-tree",
    title: "Validate Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/validate-binary-search-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Range-Bounded DFS",
    subPattern: "Global Ancestor Bounds",
    optimalTime: "O(n)",
    optimalSpace: "O(h)",
    hints: [
      "Checking only immediate children is insufficient.",
      "Pass `(low, high)` bounds down: `(low, node.val)` for left, `(node.val, high)` for right.",
    ],
    keyInsight: "Every node in a BST must lie strictly within the open interval imposed by all of its ancestors.",
    approachSteps: [
      "Call `valid(root, float('-inf'), float('inf'))`.",
      "Return `True` if `not node`. If not `(low < node.val < high)`, return `False`.",
      "Return `valid(node.left, low, node.val) and valid(node.right, node.val, high)`.",
    ],
    relatedProblemIds: [94, 99],
    resources: [
      {
        id: "dsa-prob-93-lc",
        title: "LeetCode 98: Validate Binary Search Tree",
        url: "https://leetcode.com/problems/validate-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 94,
    slug: "kth-smallest-element-in-a-bst",
    title: "Kth Smallest Element in a BST",
    phaseOrder: 10,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/kth-smallest-element-in-a-bst/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Iterative Inorder Stack",
    subPattern: "Early-Stop Inorder",
    optimalTime: "O(h + k)",
    optimalSpace: "O(h)",
    hints: [
      "Inorder traversal visits BST nodes in ascending order.",
      "Use an iterative stack and stop as soon as `k` nodes have been popped.",
    ],
    keyInsight: "Iterative inorder traversal stops after `k` pops without visiting the rest of the tree.",
    approachSteps: [
      "Initialize `stack = []` and `curr = root`.",
      "While `curr or stack`: push left spine, pop `curr`, decrement `k`, and return `curr.val` when `k == 0`.",
      "Advance `curr = curr.right`.",
    ],
    relatedProblemIds: [93, 98],
    resources: [
      {
        id: "dsa-prob-94-lc",
        title: "LeetCode 230: Kth Smallest Element in a BST",
        url: "https://leetcode.com/problems/kth-smallest-element-in-a-bst/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 95,
    slug: "lowest-common-ancestor-of-a-binary-search-tree",
    title: "Lowest Common Ancestor of a Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-search-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Iterative BST Split",
    subPattern: "Value-Guided Descent",
    optimalTime: "O(h)",
    optimalSpace: "O(1)",
    hints: [
      "If both `p.val` and `q.val` are smaller than `curr.val`, LCA is in `curr.left`.",
      "If both are larger, LCA is in `curr.right`; otherwise `curr` is the split point.",
    ],
    keyInsight: "The first node whose value lies between `p.val` and `q.val` (inclusive) is their LCA.",
    approachSteps: [
      "Start `curr = root`.",
      "While `curr`: if both `< curr.val`, go left; elif both `> curr.val`, go right; else return `curr`.",
    ],
    relatedProblemIds: [88, 91],
    resources: [
      {
        id: "dsa-prob-95-lc",
        title: "LeetCode 235: Lowest Common Ancestor of a Binary Search Tree",
        url: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 96,
    slug: "delete-node-in-a-bst",
    title: "Delete Node in a BST",
    phaseOrder: 10,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/delete-node-in-a-bst/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "BST Successor Replacement",
    subPattern: "0/1/2-Child Deletion",
    optimalTime: "O(h)",
    optimalSpace: "O(h) rec / O(1) iter",
    hints: [
      "If the target node has 0 or 1 child, return its non-null child (or `None`).",
      "If it has 2 children, copy the minimum value from `node.right` (inorder successor), then delete that successor from `node.right`.",
    ],
    keyInsight: "Replacing a 2-child node with its inorder successor preserves global BST ordering and reduces deletion to a 0/1-child case.",
    approachSteps: [
      "If `not root`: return `None`. Recurse left if `key < root.val`, right if `key > root.val`.",
      "When `key == root.val`: if `not root.left`, return `root.right`; if `not root.right`, return `root.left`.",
      "Otherwise find `succ` (leftmost node of `root.right`), set `root.val = succ.val`, and set `root.right = deleteNode(root.right, succ.val)`.",
    ],
    relatedProblemIds: [92, 94],
    resources: [
      {
        id: "dsa-prob-96-lc",
        title: "LeetCode 450: Delete Node in a BST",
        url: "https://leetcode.com/problems/delete-node-in-a-bst/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 97,
    slug: "convert-sorted-array-to-binary-search-tree",
    title: "Convert Sorted Array to Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/convert-sorted-array-to-binary-search-tree/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Divide & Conquer BST Build",
    subPattern: "Midpoint Root Selection",
    optimalTime: "O(n)",
    optimalSpace: "O(log n) aux",
    hints: [
      "Choose the middle element `mid = (l + r) // 2` as the root so left and right halves differ by at most 1 node.",
      "Pass index bounds `(l, r)` instead of array slices to avoid O(n) copy overhead.",
    ],
    keyInsight: "Picking the subarray median as root at every level guarantees a height-balanced BST in O(n) time.",
    approachSteps: [
      "Define `build(l, r)`: return `None` if `l > r`.",
      "Compute `mid = (l + r) // 2` and create `node = TreeNode(nums[mid])`.",
      "Set `node.left = build(l, mid - 1)` and `node.right = build(mid + 1, r)` and return `node`.",
    ],
    relatedProblemIds: [93],
    resources: [
      {
        id: "dsa-prob-97-lc",
        title: "LeetCode 108: Convert Sorted Array to Binary Search Tree",
        url: "https://leetcode.com/problems/convert-sorted-array-to-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 98,
    slug: "binary-search-tree-iterator",
    title: "Binary Search Tree Iterator",
    phaseOrder: 10,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/binary-search-tree-iterator/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Controlled Inorder Stack",
    subPattern: "Lazy Left-Spine Push",
    optimalTime: "O(1) amortized",
    optimalSpace: "O(h)",
    hints: [
      "Write a helper `_push_left(node)` that pushes `node` and all its `.left` descendants.",
      "On `next()`, pop `node`, call `_push_left(node.right)`, and return `node.val`.",
    ],
    keyInsight: "Each node is pushed onto the stack once and popped once across the entire iteration, giving O(1) amortized `next()` in O(h) space.",
    approachSteps: [
      "In `__init__`: initialize `self.stack = []` and call `self._push_left(root)`.",
      "In `hasNext()`: return `bool(self.stack)`.",
      "In `next()`: pop `node = self.stack.pop()`, call `self._push_left(node.right)`, and return `node.val`.",
    ],
    relatedProblemIds: [94, 99],
    resources: [
      {
        id: "dsa-prob-98-lc",
        title: "LeetCode 173: Binary Search Tree Iterator",
        url: "https://leetcode.com/problems/binary-search-tree-iterator/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 99,
    slug: "recover-binary-search-tree",
    title: "Recover Binary Search Tree",
    phaseOrder: 10,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/recover-binary-search-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Morris Inorder Traversal",
    subPattern: "Inversion Detection + O(1) Space",
    optimalTime: "O(n)",
    optimalSpace: "O(1) Morris (O(h) stack)",
    hints: [
      "Swapping two nodes in a BST creates 1 or 2 inversions (`prev.val > curr.val`) in its inorder sequence.",
      "On the first inversion, record `first = prev` and `second = curr`; on a second inversion, update `second = curr`.",
    ],
    keyInsight: "Morris traversal threads predecessors temporarily so we can detect the two swapped nodes in O(1) auxiliary space.",
    approachSteps: [
      "Traverse inorder (using Morris threading for O(1) space) tracking `prev`, `first`, and `second`.",
      "Whenever `prev and prev.val > curr.val`: if `first is None`, set `first = prev`; always set `second = curr`.",
      "After traversal, swap `first.val, second.val = second.val, first.val`.",
    ],
    relatedProblemIds: [93, 98],
    resources: [
      {
        id: "dsa-prob-99-lc",
        title: "LeetCode 99: Recover Binary Search Tree",
        url: "https://leetcode.com/problems/recover-binary-search-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 100,
    slug: "serialize-and-deserialize-binary-tree",
    title: "Serialize and Deserialize Binary Tree",
    phaseOrder: 10,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/serialize-and-deserialize-binary-tree/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Pre-Order DFS / BFS Codec",
    subPattern: "Null-Marker Encoding",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Emit a sentinel like `'#'` for every `None` child during Preorder DFS.",
      "During `deserialize`, consume tokens from an iterator in the exact same Preorder sequence.",
    ],
    keyInsight: "Recording explicit null markers makes a single Preorder traversal uniquely invertible in O(n) time.",
    approachSteps: [
      "`serialize`: run Preorder DFS appending `str(node.val)` or `'#'` for `None`, then join with `','`.",
      "`deserialize`: create `tokens = iter(data.split(','))`.",
      "Define `build()`: read `tok = next(tokens)`; if `tok == '#'`, return `None`; else construct `TreeNode(int(tok))` with `left = build()` and `right = build()`.",
    ],
    relatedProblemIds: [84, 85],
    resources: [
      {
        id: "dsa-prob-100-lc",
        title: "LeetCode 297: Serialize and Deserialize Binary Tree",
        url: "https://leetcode.com/problems/serialize-and-deserialize-binary-tree/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },

  // Phase 11 (101-110): Heaps & Priority Queues
  {
    id: 101,
    slug: "kth-largest-element-in-a-stream",
    title: "Kth Largest Element in a Stream",
    phaseOrder: 11,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/kth-largest-element-in-a-stream/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Size-K Min-Heap",
    subPattern: "Streaming Top-K",
    optimalTime: "O(n log k) init / O(log k) add",
    optimalSpace: "O(k)",
    hints: [
      "Maintain a min-heap of at most `k` largest elements seen so far.",
      "The root `heap[0]` is always the kth largest element.",
    ],
    keyInsight: "Evicting the smallest element whenever `len(heap) > k` keeps the top `k` elements with the kth largest at index 0.",
    approachSteps: [
      "In `__init__`: `heapq.heapify(nums)`, then `heappop` until `len(nums) <= k`.",
      "In `add(val)`: `heappush(self.heap, val)`, pop if `len(self.heap) > self.k`, and return `self.heap[0]`.",
    ],
    relatedProblemIds: [102, 104],
    resources: [
      {
        id: "dsa-prob-101-lc",
        title: "LeetCode 703: Kth Largest Element in a Stream",
        url: "https://leetcode.com/problems/kth-largest-element-in-a-stream/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 102,
    slug: "kth-largest-element-in-an-array",
    title: "Kth Largest Element in an Array",
    phaseOrder: 11,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Min-Heap / Quickselect",
    subPattern: "Order Statistic Selection",
    optimalTime: "O(n) avg Quickselect / O(n log k) heap",
    optimalSpace: "O(1) iter / O(k) heap",
    hints: [
      "Size-k min-heap gives guaranteed O(n log k) worst-case time.",
      "3-way randomized Quickselect handles duplicate-heavy inputs in O(n) average time.",
    ],
    keyInsight: "A size-k min-heap avoids O(n^2) worst-case Quickselect pivots while using only O(k) extra memory.",
    approachSteps: [
      "Build a min-heap from the first `k` elements (`heapq.heapify`).",
      "For each remaining `x`: if `x > heap[0]`, call `heapq.heapreplace(heap, x)`.",
      "Return `heap[0]`.",
    ],
    relatedProblemIds: [101, 104],
    resources: [
      {
        id: "dsa-prob-102-lc",
        title: "LeetCode 215: Kth Largest Element in an Array",
        url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 103,
    slug: "last-stone-weight",
    title: "Last Stone Weight",
    phaseOrder: 11,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/last-stone-weight/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Max-Heap Simulation",
    subPattern: "Negated Min-Heap",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Negate all stone weights to turn `heapq` into a max-heap.",
      "Pop the two heaviest stones; if unequal, push their negated difference.",
    ],
    keyInsight: "Negation lets Python's `heapq` simulate a max-heap in O(n) setup and O(log n) per smash.",
    approachSteps: [
      "Create `h = [-s for s in stones]` and `heapq.heapify(h)`.",
      "While `len(h) > 1`: pop `y = -heappop(h)` and `x = -heappop(h)`. If `y != x`, push `-(y - x)`.",
      "Return `-h[0]` if `h` else `0`.",
    ],
    relatedProblemIds: [105],
    resources: [
      {
        id: "dsa-prob-103-lc",
        title: "LeetCode 1046: Last Stone Weight",
        url: "https://leetcode.com/problems/last-stone-weight/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 104,
    slug: "k-closest-points-to-origin",
    title: "K Closest Points to Origin",
    phaseOrder: 11,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/k-closest-points-to-origin/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Size-K Max-Heap / Quickselect",
    subPattern: "Squared Distance Selection",
    optimalTime: "O(n log k) heap / O(n) avg",
    optimalSpace: "O(k)",
    hints: [
      "Compare squared distance `x*x + y*y` to avoid `sqrt` precision loss.",
      "Push `(-(x*x + y*y), x, y)` into a size-K heap so the farthest of the K candidates is evicted.",
    ],
    keyInsight: "Finding the K *smallest* distances uses a size-K *max*-heap (via negated squared distance).",
    approachSteps: [
      "Initialize `heap = []`.",
      "For `(x, y)` in `points`: push `(-(x*x + y*y), x, y)`; if `len(heap) > k`, `heappop(heap)`.",
      "Return `[[x, y] for _, x, y in heap]`.",
    ],
    relatedProblemIds: [101, 102],
    resources: [
      {
        id: "dsa-prob-104-lc",
        title: "LeetCode 973: K Closest Points to Origin",
        url: "https://leetcode.com/problems/k-closest-points-to-origin/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 105,
    slug: "task-scheduler",
    title: "Task Scheduler",
    phaseOrder: 11,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/task-scheduler/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Math / Max-Heap",
    subPattern: "Cooldown Frequency Scheduling",
    optimalTime: "O(n)",
    optimalSpace: "O(1) (26 tasks)",
    hints: [
      "Heap simulation: greedily pick the highest-frequency ready task and place cooled tasks in a `deque`.",
      "Math O(n): `max_freq` tasks create `max_freq - 1` frames of length `n + 1`, plus `count_of_max_freq` trailing tasks.",
    ],
    keyInsight: "The most frequent task dictates the idle frame skeleton; remaining tasks fill idle slots or expand total length to `len(tasks)`.",
    approachSteps: [
      "Count task frequencies with `Counter(tasks)`.",
      "Find `max_f = max(counts.values())` and `num_max = sum(1 for c in counts.values() if c == max_f)`.",
      "Return `max(len(tasks), (max_f - 1) * (n + 1) + num_max)`.",
    ],
    relatedProblemIds: [103, 110],
    resources: [
      {
        id: "dsa-prob-105-lc",
        title: "LeetCode 621: Task Scheduler",
        url: "https://leetcode.com/problems/task-scheduler/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 106,
    slug: "find-median-from-data-stream",
    title: "Find Median from Data Stream",
    phaseOrder: 11,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/find-median-from-data-stream/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Two Heaps (Min + Max)",
    subPattern: "Balanced Partition Heaps",
    optimalTime: "O(log n) add / O(1) median",
    optimalSpace: "O(n)",
    hints: [
      "Keep the smaller half in a max-heap (`low`) and the larger half in a min-heap (`high`).",
      "Always route a new value through `low` -> `high`, then rebalance if `len(high) > len(low)`.",
    ],
    keyInsight: "Balancing two opposite-order heaps exposes the middle one or two elements at `low[0]` and `high[0]` in O(1).",
    approachSteps: [
      "In `addNum(num)`: push `-num` to `low`, pop `-heappop(low)` and push to `high`.",
      "If `len(high) > len(low)`: pop `heappop(high)` and push `-val` to `low`.",
      "In `findMedian()`: return `-low[0]` if `len(low) > len(high)` else `(-low[0] + high[0]) / 2`.",
    ],
    relatedProblemIds: [101, 102],
    resources: [
      {
        id: "dsa-prob-106-lc",
        title: "LeetCode 295: Find Median from Data Stream",
        url: "https://leetcode.com/problems/find-median-from-data-stream/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 107,
    slug: "merge-k-sorted-lists",
    title: "Merge k Sorted Lists",
    phaseOrder: 11,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/merge-k-sorted-lists/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "K-Way Min-Heap / D&C",
    subPattern: "Tuple Tie-Breaker Merge",
    optimalTime: "O(N log k)",
    optimalSpace: "O(k) heap / O(1) iter D&C",
    hints: [
      "Push `(node.val, idx, node)` for each non-empty list head into a min-heap.",
      "Pop the smallest node, append to result `tail`, and push `node.next` if non-null.",
    ],
    keyInsight: "A size-k min-heap selects the next global minimum across k lists in O(log k) instead of O(k).",
    approachSteps: [
      "Initialize `heap = [(node.val, i, node) for i, node in enumerate(lists) if node]` and `heapq.heapify(heap)`.",
      "Create `dummy = ListNode()` and `tail = dummy`.",
      "While `heap`: pop `(val, i, node)`, attach `tail.next = node`, advance `tail`, and if `node.next`, push `(node.next.val, i, node.next)`. Return `dummy.next`.",
    ],
    relatedProblemIds: [72, 108],
    resources: [
      {
        id: "dsa-prob-107-lc",
        title: "LeetCode 23: Merge k Sorted Lists",
        url: "https://leetcode.com/problems/merge-k-sorted-lists/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 108,
    slug: "smallest-range-covering-elements-from-k-lists",
    title: "Smallest Range Covering Elements from K Lists",
    phaseOrder: 11,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/smallest-range-covering-elements-from-k-lists/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "K-Way Min-Heap + Running Max",
    subPattern: "Multi-List Window",
    optimalTime: "O(N log k)",
    optimalSpace: "O(k)",
    hints: [
      "Maintain one element from each of the `k` lists in a min-heap while tracking `curr_max`.",
      "Pop the minimum, check `[curr_min, curr_max]`, and advance that list's pointer; stop when any list ends.",
    ],
    keyInsight: "To shrink `[curr_min, curr_max]`, the only way to improve the lower bound is to advance the list holding `curr_min`.",
    approachSteps: [
      "Push `(nums[i][0], i, 0)` for `i in range(k)` into `heap` and set `curr_max = max(row[0] for row in nums)`.",
      "While `len(heap) == k`: pop `(curr_min, r, c)`. Update best range if `curr_max - curr_min < best[1] - best[0]`.",
      "If `c + 1 == len(nums[r])`, break; else push `nxt = nums[r][c + 1]` and update `curr_max = max(curr_max, nxt)`.",
    ],
    relatedProblemIds: [107],
    resources: [
      {
        id: "dsa-prob-108-lc",
        title: "LeetCode 632: Smallest Range Covering Elements from K Lists",
        url: "https://leetcode.com/problems/smallest-range-covering-elements-from-k-lists/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 109,
    slug: "maximum-performance-of-a-team",
    title: "Maximum Performance of a Team",
    phaseOrder: 11,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/maximum-performance-of-a-team/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Sort Efficiency + Min-Heap",
    subPattern: "Top-K Sum Under Threshold",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Sort engineers by `efficiency` descending so each engineer becomes the minimum efficiency of the current prefix.",
      "Keep at most `k` highest `speed` values in a min-heap, tracking `speed_sum`.",
    ],
    keyInsight: "Fixing the minimum efficiency by sorting descending reduces the problem to maintaining the top-K sum of speeds.",
    approachSteps: [
      "Sort `zip(efficiency, speed)` by efficiency descending.",
      "Iterate `(eff, spd)`: push `spd` to `speed_heap` and add to `speed_sum`; if `len(speed_heap) > k`, subtract `heappop(speed_heap)`.",
      "Update `best = max(best, speed_sum * eff)` and return `best % (10**9 + 7)`.",
    ],
    relatedProblemIds: [101, 110],
    resources: [
      {
        id: "dsa-prob-109-lc",
        title: "LeetCode 1383: Maximum Performance of a Team",
        url: "https://leetcode.com/problems/maximum-performance-of-a-team/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 110,
    slug: "single-threaded-cpu",
    title: "Single-Threaded CPU",
    phaseOrder: 11,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/single-threaded-cpu/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Processing Min-Heap",
    subPattern: "Event-Driven Priority Queue",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Sort tasks by `(enqueueTime, processingTime, originalIndex)`.",
      "If the available min-heap is empty and `time < tasks[i][0]`, fast-forward `time = tasks[i][0]`.",
    ],
    keyInsight: "Fast-forwarding idle clock time directly to the next task's `enqueueTime` keeps simulation O(n log n) regardless of timestamp magnitude.",
    approachSteps: [
      "Sort tasks with original indices by `enqueueTime`.",
      "While `i < n or heap`: if `not heap`, set `time = max(time, sorted_tasks[i][0])`.",
      "Push all tasks with `enqueueTime <= time` into `heap` as `(procTime, origIdx)`. Pop shortest task, append `origIdx`, and advance `time += procTime`.",
    ],
    relatedProblemIds: [105, 109],
    resources: [
      {
        id: "dsa-prob-110-lc",
        title: "LeetCode 1834: Single-Threaded CPU",
        url: "https://leetcode.com/problems/single-threaded-cpu/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },

  // Phase 12 (111-120): Recursion & Backtracking
  {
    id: 111,
    slug: "subsets",
    title: "Subsets",
    phaseOrder: 12,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/subsets/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Backtracking",
    subPattern: "Power Set Generation",
    optimalTime: "O(n * 2^n)",
    optimalSpace: "O(n) aux",
    hints: [
      "Record `path.copy()` at every node of the decision tree, not just leaves.",
      "Advance `start` to `i + 1` so each subset is generated once.",
    ],
    keyInsight: "Every prefix on the Choose-Explore-Unchoose tree represents a distinct subset.",
    approachSteps: [
      "Define `backtrack(start)` and immediately append `path.copy()` to `res`.",
      "Loop `i` from `start` to `len(nums) - 1`: append `nums[i]`, recurse `backtrack(i + 1)`, then `path.pop()`.",
      "Call `backtrack(0)` and return `res`.",
    ],
    relatedProblemIds: [112, 114],
    resources: [
      {
        id: "dsa-prob-111-lc",
        title: "LeetCode 78: Subsets",
        url: "https://leetcode.com/problems/subsets/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 112,
    slug: "combination-sum",
    title: "Combination Sum",
    phaseOrder: 12,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/combination-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Unbounded Backtracking",
    subPattern: "Reuse-Allowed Search",
    optimalTime: "O(n^(T/M + 1))",
    optimalSpace: "O(T/M) aux",
    hints: [
      "Pass `i` (not `i + 1`) to allow reusing the same candidate.",
      "Sort `candidates` and `break` as soon as `candidates[i] > rem`.",
    ],
    keyInsight: "Enforcing non-decreasing candidate indices (`i` onward) allows unlimited reuse without producing duplicate permutations.",
    approachSteps: [
      "Sort `candidates`.",
      "In `dfs(start, rem)`: if `rem == 0`, append `path.copy()` and return.",
      "For `i` in `range(start, len(candidates))`: if `candidates[i] > rem`: `break`; append, recurse `dfs(i, rem - candidates[i])`, and pop.",
    ],
    relatedProblemIds: [111, 115],
    resources: [
      {
        id: "dsa-prob-112-lc",
        title: "LeetCode 39: Combination Sum",
        url: "https://leetcode.com/problems/combination-sum/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 113,
    slug: "permutations",
    title: "Permutations",
    phaseOrder: 12,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/permutations/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Backtracking",
    subPattern: "Used-Flag Permutation Tree",
    optimalTime: "O(n * n!)",
    optimalSpace: "O(n) aux",
    hints: [
      "Unlike combinations, permutations can pick earlier unused elements, so track `used = [False] * n`.",
      "Record `path.copy()` when `len(path) == len(nums)`.",
    ],
    keyInsight: "Tracking a boolean `used` array lets every position choose from all remaining unplaced elements.",
    approachSteps: [
      "Initialize `used = [False] * len(nums)` and `path = []`.",
      "If `len(path) == len(nums)`: append `path.copy()` and return.",
      "For `i` in `range(len(nums))`: if `not used[i]`, mark `used[i] = True`, append `nums[i]`, recurse, pop, and reset `used[i] = False`.",
    ],
    relatedProblemIds: [111, 114],
    resources: [
      {
        id: "dsa-prob-113-lc",
        title: "LeetCode 46: Permutations",
        url: "https://leetcode.com/problems/permutations/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 114,
    slug: "subsets-ii",
    title: "Subsets II",
    phaseOrder: 12,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/subsets-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Deduplicated Backtracking",
    subPattern: "Sibling Duplicate Skip",
    optimalTime: "O(n * 2^n)",
    optimalSpace: "O(n) aux",
    hints: [
      "Sort `nums` first so duplicate values are adjacent.",
      "Skip `i > start and nums[i] == nums[i - 1]`.",
    ],
    keyInsight: "Skipping equal values only at the same tree depth (`i > start`) deduplicates subsets without blocking `[2, 2]`.",
    approachSteps: [
      "Sort `nums`.",
      "In `backtrack(start)`: append `path.copy()`.",
      "For `i` in `range(start, len(nums))`: if `i > start and nums[i] == nums[i - 1]: continue`; choose, recurse `i + 1`, and pop.",
    ],
    relatedProblemIds: [111, 115],
    resources: [
      {
        id: "dsa-prob-114-lc",
        title: "LeetCode 90: Subsets II",
        url: "https://leetcode.com/problems/subsets-ii/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 115,
    slug: "combination-sum-ii",
    title: "Combination Sum II",
    phaseOrder: 12,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/combination-sum-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Deduplicated Backtracking",
    subPattern: "Single-Use + Sibling Skip",
    optimalTime: "O(n * 2^n)",
    optimalSpace: "O(n) aux",
    hints: [
      "Each index can be used at most once (`i + 1`), and duplicates must be skipped with `i > start and candidates[i] == candidates[i - 1]`.",
      "Break early when `candidates[i] > rem`.",
    ],
    keyInsight: "Combining sorted sibling skipping with `i + 1` single-use indexing handles duplicate candidates cleanly.",
    approachSteps: [
      "Sort `candidates`.",
      "In `dfs(start, rem)`: if `rem == 0`, append `path.copy()` and return.",
      "For `i` in `range(start, len(candidates))`: if `i > start and candidates[i] == candidates[i - 1]: continue`; if `candidates[i] > rem`: `break`; append, recurse `dfs(i + 1, rem - candidates[i])`, pop.",
    ],
    relatedProblemIds: [112, 114],
    resources: [
      {
        id: "dsa-prob-115-lc",
        title: "LeetCode 40: Combination Sum II",
        url: "https://leetcode.com/problems/combination-sum-ii/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 116,
    slug: "letter-combinations-of-a-phone-number",
    title: "Letter Combinations of a Phone Number",
    phaseOrder: 12,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/letter-combinations-of-a-phone-number/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Digit-Mapping Backtracking",
    subPattern: "Fixed-Depth Cartesian Product",
    optimalTime: "O(n * 4^n)",
    optimalSpace: "O(n) aux",
    hints: [
      "Handle `if not digits: return []` upfront.",
      "At index `idx`, iterate over the 3-4 letters mapped to `digits[idx]`.",
    ],
    keyInsight: "Each digit position fixes one branching layer of size 3 or 4, forming a tree of exact depth `len(digits)`.",
    approachSteps: [
      "Return `[]` if `not digits`. Define digit-to-letters mapping.",
      "In `dfs(idx)`: if `idx == len(digits)`, append `''.join(path)` and return.",
      "For `ch` in `mapping[digits[idx]]`: append `ch`, recurse `dfs(idx + 1)`, and `path.pop()`.",
    ],
    relatedProblemIds: [111, 113],
    resources: [
      {
        id: "dsa-prob-116-lc",
        title: "LeetCode 17: Letter Combinations of a Phone Number",
        url: "https://leetcode.com/problems/letter-combinations-of-a-phone-number/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 117,
    slug: "word-search",
    title: "Word Search",
    phaseOrder: 12,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/word-search/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Grid Backtracking DFS",
    subPattern: "In-Place Visited Marking",
    optimalTime: "O(m * n * 3^L)",
    optimalSpace: "O(L)",
    hints: [
      "Temporarily set `board[r][c] = '#'` before recursing to 4 neighbors, then restore it.",
      "Optional pruning: if the last char is rarer than the first, search `word[::-1]`.",
    ],
    keyInsight: "Mutating the grid cell in-place and restoring on backtrack enforces single-use path cells in O(L) stack space.",
    approachSteps: [
      "For every cell `(r, c)` matching `word[0]`, call `dfs(r, c, 0)`.",
      "In `dfs(r, c, idx)`: if `idx == len(word)`, return `True`; check bounds and `board[r][c] == word[idx]`.",
      "Save `tmp = board[r][c]`, mark `'#'`, check 4 neighbors for `idx + 1`, restore `board[r][c] = tmp`.",
    ],
    relatedProblemIds: [118, 122],
    resources: [
      {
        id: "dsa-prob-117-lc",
        title: "LeetCode 79: Word Search",
        url: "https://leetcode.com/problems/word-search/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 118,
    slug: "palindrome-partitioning",
    title: "Palindrome Partitioning",
    phaseOrder: 12,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/palindrome-partitioning/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Backtracking + Palindrome DP",
    subPattern: "Prefix Cut Search",
    optimalTime: "O(n * 2^n)",
    optimalSpace: "O(n^2) DP (O(n) no DP)",
    hints: [
      "At index `start`, try every `end` from `start` to `n - 1` where `s[start:end+1]` is a palindrome.",
      "Precomputing `is_pal[l][r]` in O(n^2) avoids repeated substring checks.",
    ],
    keyInsight: "Only branching on palindromic prefixes guarantees every leaf at `start == n` is a valid partition.",
    approachSteps: [
      "Precompute `is_pal[l][r]` (or use a helper `is_palindrome(l, r)`).",
      "In `dfs(start)`: if `start == len(s)`, append `path.copy()` and return.",
      "For `end` in `range(start, len(s))`: if `is_pal[start][end]`, append `s[start:end+1]`, recurse `dfs(end + 1)`, and `path.pop()`.",
    ],
    relatedProblemIds: [111, 117],
    resources: [
      {
        id: "dsa-prob-118-lc",
        title: "LeetCode 131: Palindrome Partitioning",
        url: "https://leetcode.com/problems/palindrome-partitioning/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 119,
    slug: "n-queens",
    title: "N-Queens",
    phaseOrder: 12,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/n-queens/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Constraint-Set Backtracking",
    subPattern: "Row-by-Row Diagonal Sets",
    optimalTime: "O(n!)",
    optimalSpace: "O(n^2) board / O(n) sets",
    hints: [
      "Place exactly one queen per row `r` from `0` to `n - 1`.",
      "All cells on the same main diagonal share `r - c`; all cells on the same anti-diagonal share `r + c`.",
    ],
    keyInsight: "Tracking occupied columns, `r - c`, and `r + c` diagonals in sets gives O(1) conflict checks without scanning the board.",
    approachSteps: [
      "Maintain `cols`, `neg_diag`, and `pos_diag` sets plus an `n x n` char board.",
      "In `dfs(r)`: if `r == n`, format board rows and append to `res`.",
      "For `c` in `range(n)`: skip if `c in cols or (r - c) in neg_diag or (r + c) in pos_diag`; add to sets & place `'Q'`, recurse `dfs(r + 1)`, then undo.",
    ],
    relatedProblemIds: [120],
    resources: [
      {
        id: "dsa-prob-119-lc",
        title: "LeetCode 51: N-Queens",
        url: "https://leetcode.com/problems/n-queens/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
  {
    id: 120,
    slug: "sudoku-solver",
    title: "Sudoku Solver",
    phaseOrder: 12,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/sudoku-solver/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Bitmask Constraint Backtracking",
    subPattern: "Row/Col/Box Bitmask Pruning",
    optimalTime: "O(9^E)",
    optimalSpace: "O(1) (fixed 9x9)",
    hints: [
      "Collect all empty cells `(r, c)` upfront and track 9-bit masks for each row, column, and 3x3 box (`(r // 3) * 3 + c // 3`).",
      "Optionally pick the empty cell with the fewest remaining candidates (MRV heuristic) for massive speedup.",
    ],
    keyInsight: "Row, column, and 3x3 box bitmasks check digit validity in a single bitwise AND/OR.",
    approachSteps: [
      "Initialize `rows[9]`, `cols[9]`, `boxes[9]` bitmasks from prefilled digits and list `empties`.",
      "In `dfs(idx)`: if `idx == len(empties)`, return `True`. Compute `avail = ~(rows[r] | cols[c] | boxes[b]) & 0x1FF`.",
      "Iterate set bits `d` of `avail`: toggle bit in masks & set `board[r][c]`, recurse `dfs(idx + 1)` (returning `True` on success), else toggle bits back and reset `'.'`.",
    ],
    relatedProblemIds: [119],
    resources: [
      {
        id: "dsa-prob-120-lc",
        title: "LeetCode 37: Sudoku Solver",
        url: "https://leetcode.com/problems/sudoku-solver/",
        kind: "leetcode",
        source: "LeetCode",
      },
    ],
  },
];
