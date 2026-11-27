import type { DSAPhase, DSAProblem } from "./schema";

export const dsaPhases0To6: DSAPhase[] = [
  {
    id: "phase-0",
    order: 0,
    title: "Programming & DSA Foundations",
    subtitle: "Complexity, Python Internals & Problem-Solving Mechanics",
    summary:
      "Build the mathematical and Python 3 foundation required for every algorithmic pattern: asymptotic notation, amortized analysis, recursion vs iteration, core Python data structure internals, and disciplined debugging.",
    estimatedWeeks: 1,
    visualizerId: "complexity-curves",
    problemIds: [],
    resources: [
      {
        id: "p0-res-py-complexity",
        title: "Python TimeComplexity Wiki",
        url: "https://docs.python.org/3/builtins/time-complexity.html",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p0-res-py-ds",
        title: "Python Data Structures Tutorial",
        url: "https://docs.python.org/3/tutorial/datastructures.html",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p0-res-py-sys",
        title: "Python sys — Recursion & Memory Limits",
        url: "https://docs.python.org/3/library/sys.html",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p0-res-nc-py",
        title: "NeetCode: Python for Coding Interviews",
        url: "https://neetcode.io/courses/python-for-coding-interviews/0",
        kind: "neetcode",
        source: "NeetCode",
      },
      {
        id: "p0-res-gfg-cheat",
        title: "Complexity Cheat Sheet for Python Operations",
        url: "https://www.geeksforgeeks.org/python/complexity-cheat-sheet-for-python-operations/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "p0-res-mit-lec1",
        title: "MIT 6.006 Lecture 1: Algorithms & Computation",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec1/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
    lesson: {
      id: "lesson-phase-0",
      phaseId: "phase-0",
      title: "Asymptotic Analysis, Recursion & Python Data Structure Internals",
      visualizerId: "complexity-curves",
      estimatedMinutes: 60,
      sections: {
        overview:
          "Data Structures and Algorithms (DSA) are the building blocks for organizing data in memory and transforming it within strict time and memory budgets. Companies test DSA because it measures problem decomposition, invariant reasoning, complexity trade-offs, and bug-free implementation under constraints. Before jumping into LeetCode patterns, master how operations scale (O(1), O(log n), O(n), O(n log n), O(n^2), O(2^n)) and what Python's built-in containers actually cost under the hood.\n\nComplexity Comparison Table (n = 10^5 benchmark):\n- O(1) Constant: dict lookup, list index, set add -> ~1 op\n- O(log n) Logarithmic: binary search, heapq push/pop -> ~17 ops\n- O(n) Linear: single loop, two pointers, sliding window -> 10^5 ops\n- O(n log n) Linearithmic: Timsort (list.sort), divide-and-conquer -> ~1.7 x 10^6 ops\n- O(n^2) Quadratic: nested pairs loop (safe only up to n ~ 2000) -> 10^10 ops (TLE)\n- O(2^n) Exponential: naive recursion/subsets (safe only up to n ~ 20) -> 10^30 ops\n\nSelf-Assessment Exercises:\n1. Predict why `x in my_list` inside a loop makes a linear scan O(n^2), and fix it with a `set`.\n2. Trace the recursion call stack of `fib(5)` and count duplicate subproblems.\n3. Explain why `list.append()` is O(1) amortized while `list.pop(0)` is O(n).",
        prerequisites: [
          "Basic Python 3 syntax (functions, loops, conditionals, classes)",
          "Comfort reading indices and slices on sequences",
        ],
        whenToUse: [
          "Evaluating whether a proposed brute-force approach will pass n <= 10^5 (requires <= O(n log n))",
          "Choosing between list, dict, set, tuple, and collections.deque before writing code",
          "Deciding whether recursion depth fits Python's default 1000-frame limit or needs an explicit stack",
        ],
        whenNotToUse: [
          "Prematurely micro-optimizing constant factors before fixing the asymptotic bottleneck",
          "Using recursion on linear chains of length 10^5 without converting to iteration",
        ],
        coreInvariants: [
          "Big-O (O) gives an asymptotic upper bound; Big-Omega (Omega) gives a lower bound; Big-Theta (Theta) gives a tight bound when both match.",
          "Amortized O(1) means any sequence of k operations takes O(k) total time even if occasional resizing takes O(n).",
          "In Python, variables hold object references: mutating a passed list or dict affects the caller unless copied.",
          "Every valid recursive function has at least one reachable base case and strictly shrinks the problem state toward it.",
        ],
        visualWalkthrough:
          "Dry Run — Dynamic Array Resizing & Amortized O(1):\nStart with capacity 1, size 0.\n- append(10): fits -> 1 write. Cap=1, Size=1.\n- append(20): full -> allocate Cap=2, copy 1 item, write 20 -> 2 writes. Cap=2, Size=2.\n- append(30): full -> allocate Cap=4, copy 2 items, write 30 -> 3 writes. Cap=4, Size=3.\n- append(40): fits -> 1 write. Cap=4, Size=4.\n- append(50): full -> allocate Cap=8, copy 4 items, write 50 -> 5 writes. Cap=8, Size=5.\nTotal writes for n=8 appends: 8 normal writes + (1 + 2 + 4) copy writes = 15 < 2n -> O(1) amortized per append.",
        pythonTemplate: `from collections import deque
import heapq

def complexity_toolkit_demo(nums: list[int]) -> dict[str, object]:
    # 1. O(n) frequency count via dict
    freq: dict[int, int] = {}
    for x in nums:
        freq[x] = freq.get(x, 0) + 1

    # 2. O(1) membership via set
    unique = set(nums)

    # 3. O(1) FIFO queue via deque (avoid list.pop(0) which is O(n))
    q = deque(nums)
    first = q.popleft() if q else None

    # 4. O(n) heapify + O(log n) push/pop via heapq (min-heap)
    heap = list(nums)
    heapq.heapify(heap)
    smallest = heapq.heappop(heap) if heap else None

    # 5. O(n log n) Timsort
    ordered = sorted(nums)
    return {
        "freq": freq,
        "unique_count": len(unique),
        "first": first,
        "smallest": smallest,
        "ordered": ordered,
    }`,
        templateAnnotations: [
          {
            line: "freq[x] = freq.get(x, 0) + 1",
            explanation:
              "Hash-map lookup and insertion in O(1) average time; avoids KeyError.",
          },
          {
            line: "unique = set(nums)",
            explanation:
              "Builds a hash set in O(n) so subsequent `x in unique` checks run in O(1) average time.",
          },
          {
            line: "first = q.popleft() if q else None",
            explanation:
              "collections.deque supports O(1) popleft/appendleft via doubly-linked blocks, unlike list.pop(0) which shifts n elements.",
          },
          {
            line: "heapq.heapify(heap)",
            explanation:
              "Transforms a list into a valid min-heap in-place in O(n) time (faster than n repeated heappush calls).",
          },
          {
            line: "ordered = sorted(nums)",
            explanation:
              "Python's Timsort runs in O(n log n) worst-case and O(n) on already-sorted runs, without mutating `nums`.",
          },
        ],
        complexityAnalysis: {
          time: "O(n log n) overall (dominated by sorted)",
          space: "O(n) for auxiliary containers",
          explanation:
            "Building `freq`, `unique`, `q`, and `heap` each take O(n) time. Calling `sorted(nums)` takes O(n log n) worst-case time and O(n) auxiliary space in Timsort.",
        },
        variants: [
          {
            name: "Tail-Call / Iterative Conversion",
            description:
              "Convert linear recursion into a `while` loop with an explicit stack to eliminate O(n) call-frame overhead and avoid RecursionError.",
            exampleProblemId: null,
          },
          {
            name: "Max-Heap via Negation",
            description:
              "Python's `heapq` only provides a min-heap; negate numeric priorities (`-x`) when pushing and popping to simulate a max-heap.",
            exampleProblemId: null,
          },
        ],
        edgeCases: [
          "Empty input `[]` or single-element `[x]` causing index or pop errors on unguarded containers",
          "Mutable default arguments (`def f(seen=[]):`) sharing state across function calls",
          "String concatenation in a loop (`s += ch`) degrading to O(n^2) in worst cases; prefer `''.join(parts)`",
          "RecursionError when depth exceeds ~1000 frames on skewed trees or long lists",
        ],
        commonMistakes: [
          {
            mistake:
              "Using `list.pop(0)` or `x in list` inside a loop and assuming it is O(1).",
            fix: "Use `collections.deque.popleft()` for O(1) queue pops and `set`/`dict` for O(1) membership tests.",
          },
          {
            mistake: "Mutating a list while iterating over it, skipping elements.",
            fix: "Iterate over a copy, build a new list, or use two-pointer write indices.",
          },
          {
            mistake:
              "Forgetting that Python `list[l:r]` slicing copies `r - l` elements in O(r - l) time and space.",
            fix: "Pass `(arr, left, right)` index bounds into recursive helpers instead of slicing.",
          },
        ],
        interviewTips: [
          "Always state constraints-to-complexity mapping out loud: n <= 10^5 needs O(n) or O(n log n); n <= 20 allows O(2^n).",
          "Clarify whether modifying the input array in-place is allowed before choosing O(1) vs O(n) space.",
          "Test your code mentally on empty, 1-element, all-equal, and reverse-sorted inputs before declaring done.",
        ],
        practiceBridge:
          "Completion Checklist: (1) Explain O(1) vs O(log n) vs O(n) vs O(n log n) vs O(n^2) vs O(2^n), (2) Distinguish best/average/worst/amortized bounds, (3) Pick the right Python container (`list`, `dict`, `set`, `tuple`, `deque`, `heapq`) from memory, (4) Write base-case-safe recursion and iterative equivalents. With these locked in, Phase 1 applies hash maps and sets to problems 1-10.",
        summaryTakeaways: [
          "Match input size n to target time complexity before coding.",
          "dict/set lookups are O(1) average; list membership and pop(0) are O(n).",
          "heapq is a min-heap: heapify is O(n), push/pop are O(log n).",
          "Avoid slicing in recursion; pass index boundaries instead.",
        ],
      },
    },
    topics: [
      {
        id: "p0-topic-foundations",
        phaseId: "phase-0",
        title: "DSA Purpose & Asymptotic Analysis",
        summary:
          "Why DSA matters in engineering & interviews, time/space complexity, Big-O/Omega/Theta, case analysis, growth classes, and amortized analysis.",
        order: 1,
        estimatedMinutes: 35,
        resources: [
          {
            id: "p0-t1-mit1",
            title: "MIT 6.006 Lecture 1: Algorithms & Computation",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec1/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
          {
            id: "p0-t1-mit19",
            title: "MIT 6.006 Lecture 19: Complexity",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec19/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
        subtopics: [
          {
            id: "p0-sub-1",
            title: "What is DSA",
            order: 1,
            summary:
              "Organizing memory and step-by-step transformations to solve problems reliably.",
          },
          {
            id: "p0-sub-2",
            title: "Why companies test DSA",
            order: 2,
            summary:
              "Signal on problem decomposition, edge-case rigor, and complexity trade-offs.",
          },
          {
            id: "p0-sub-3",
            title: "Time complexity",
            order: 3,
            summary: "Counting dominant elementary operations as input size n grows.",
          },
          {
            id: "p0-sub-4",
            title: "Space complexity",
            order: 4,
            summary: "Auxiliary memory plus call-stack frames beyond the input.",
          },
          {
            id: "p0-sub-5",
            title: "Big-O, Big-Omega & Big-Theta",
            order: 5,
            summary: "Upper, lower, and tight asymptotic bounds.",
          },
          {
            id: "p0-sub-6",
            title: "Best, average & worst cases",
            order: 6,
            summary: "Input-dependent bounds vs randomized/expected bounds.",
          },
          {
            id: "p0-sub-7",
            title: "Constant, log, linear, quadratic & exponential complexity",
            order: 7,
            summary:
              "O(1), O(log n), O(n), O(n log n), O(n^2), O(2^n) comparison table & constraints mapping.",
          },
          {
            id: "p0-sub-8",
            title: "Amortized analysis",
            order: 8,
            summary:
              "Average cost per operation over any worst-case sequence (e.g., dynamic array doubling).",
          },
        ],
      },
      {
        id: "p0-topic-recursion",
        phaseId: "phase-0",
        title: "Recursion, Iteration & Mutability",
        summary:
          "Call stack mechanics, base cases, converting recursion to iteration, and Python reference semantics.",
        order: 2,
        estimatedMinutes: 25,
        resources: [
          {
            id: "p0-t2-nc",
            title: "NeetCode Roadmap Overview",
            url: "https://neetcode.io/roadmap",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
        subtopics: [
          {
            id: "p0-sub-9",
            title: "Recursion fundamentals",
            order: 9,
            summary: "Base case, recursive step, call stack frames, and state shrinking.",
          },
          {
            id: "p0-sub-10",
            title: "Iteration vs recursion",
            order: 10,
            summary:
              "Trade-offs in readability, stack memory, and Python's recursion limit.",
          },
          {
            id: "p0-sub-18",
            title: "Mutable vs immutable",
            order: 11,
            summary:
              "Lists/dicts/sets vs ints/strings/tuples; aliasing and shallow vs deep copies.",
          },
          {
            id: "p0-sub-19",
            title: "Debugging & test cases",
            order: 12,
            summary:
              "Tracing invariants, boundary inputs (empty, single, duplicates, negatives), and assertions.",
          },
        ],
      },
      {
        id: "p0-topic-python-containers",
        phaseId: "phase-0",
        title: "Core Python Containers & Complexity",
        summary:
          "Internal mechanics and exact Big-O costs of Python lists, dicts, sets, tuples, stacks/queues, sorting, and heapq.",
        order: 3,
        estimatedMinutes: 35,
        resources: [
          {
            id: "p0-t3-gfg",
            title: "Python Data Structures and Algorithms",
            url: "https://www.geeksforgeeks.org/dsa/python-data-structures-and-algorithms/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "p0-t3-mit2",
            title: "MIT 6.006 Lecture 2: Data Structures",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec2/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
        subtopics: [
          {
            id: "p0-sub-11",
            title: "Python lists",
            order: 13,
            summary:
              "Dynamic array indexing O(1), append O(1) amortized, insert/pop(0) O(n).",
          },
          {
            id: "p0-sub-12",
            title: "Python dicts",
            order: 14,
            summary: "Open-addressing hash table with O(1) average lookup/insert/delete.",
          },
          {
            id: "p0-sub-13",
            title: "Python sets",
            order: 15,
            summary:
              "Hash-backed unique collections supporting O(1) membership and set algebra.",
          },
          {
            id: "p0-sub-14",
            title: "Python tuples",
            order: 16,
            summary: "Immutable, hashable fixed sequences safe as dict keys.",
          },
          {
            id: "p0-sub-15",
            title: "Stacks & queues",
            order: 17,
            summary: "LIFO with list append/pop vs FIFO with collections.deque.",
          },
          {
            id: "p0-sub-16",
            title: "Sorting",
            order: 18,
            summary:
              "Timsort O(n log n) stability, key functions, and sort() vs sorted().",
          },
          {
            id: "p0-sub-17",
            title: "heapq",
            order: 19,
            summary:
              "Binary min-heap operations: heapify O(n), heappush/heappop O(log n).",
          },
          {
            id: "p0-sub-20",
            title: "Complexity comparison table & exercises",
            order: 20,
            summary: "Side-by-side operation cheat sheet and container-selection drills.",
          },
        ],
      },
    ],
  },
  {
    id: "phase-1",
    order: 1,
    title: "Arrays & Hashing",
    subtitle: "Hash Maps, Sets, Frequency Counters & O(n) Linear Tricks",
    summary:
      "Trade O(n) hash-table space to collapse O(n^2) nested-loop lookups into O(n) single-pass solutions, and master in-place O(1) tricks like Boyer-Moore voting and prefix/suffix products.",
    estimatedWeeks: 1,
    visualizerId: "array-hash",
    problemIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    resources: [
      {
        id: "p1-res-counter",
        title: "collections.Counter — Python Docs",
        url: "https://docs.python.org/3/library/collections.html#collections.Counter",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p1-res-defaultdict",
        title: "collections.defaultdict — Python Docs",
        url: "https://docs.python.org/3/library/collections.html#collections.defaultdict",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p1-res-mit4",
        title: "MIT 6.006 Lecture 4: Hashing",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec4/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
      {
        id: "p1-res-gfg-hash",
        title: "Hash Table Data Structure — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/hash-table-data-structure/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
    ],
    lesson: {
      id: "lesson-phase-1",
      phaseId: "phase-1",
      title: "Hash Maps, Frequency Counting & Linear Array Patterns",
      visualizerId: "array-hash",
      estimatedMinutes: 45,
      sections: {
        overview:
          "Arrays give O(1) random access by index, while hash maps (`dict`) and hash sets (`set`) give O(1) average lookup by value. Combining them eliminates redundant inner loops: instead of scanning backward for a complement or counting occurrences repeatedly, store what you have already seen or build a frequency signature.",
        prerequisites: [
          "Phase 0: Python dict, set, tuple, and Big-O analysis",
          "Understanding hashable (immutable) keys such as ints, strings, and tuples",
        ],
        whenToUse: [
          "You need to check if a value or complement (`target - x`) appeared earlier in O(1)",
          "You are grouping items by an invariant signature (sorted string or 26-letter count tuple)",
          "You need frequency counts (`Counter`) or sequence-root detection (`x - 1 not in seen`)",
        ],
        whenNotToUse: [
          "The input is already sorted and O(1) extra space is required (prefer Two Pointers or Binary Search)",
          "Order statistics or range queries require maintaining sorted order dynamically",
        ],
        coreInvariants: [
          "In single-pass Two Sum, `seen[val] = idx` only stores indices strictly to the left of the current index, preventing self-pairing.",
          "In Longest Consecutive Sequence, only start counting from `x` when `x - 1 not in num_set`, so every element is visited at most twice overall.",
          "In Boyer-Moore Voting, cancelling distinct pairs preserves any strict majority element (> n/2).",
        ],
        visualWalkthrough:
          "Dry Run — Two Sum on nums = [2, 7, 11, 15], target = 9:\n- i=0, x=2: need 7. 7 in seen? No. seen = {2: 0}.\n- i=1, x=7: need 2. 2 in seen? Yes (index 0). Return [0, 1].\nTime: O(n), Space: O(n).",
        pythonTemplate: `from collections import defaultdict

def two_sum_and_grouping(nums: list[int], target: int, words: list[str]) -> tuple[list[int], list[list[str]]]:
    # Pattern A: Complement Hash Map
    seen: dict[int, int] = {}
    pair: list[int] = []
    for i, x in enumerate(nums):
        comp = target - x
        if comp in seen:
            pair = [seen[comp], i]
            break
        seen[x] = i

    # Pattern B: Frequency Tuple Grouping (O(n * k))
    groups: dict[tuple[int, ...], list[str]] = defaultdict(list)
    for w in words:
        counts = [0] * 26
        for ch in w:
            counts[ord(ch) - ord("a")] += 1
        groups[tuple(counts)].append(w)

    return pair, list(groups.values())`,
        templateAnnotations: [
          {
            line: "if comp in seen:",
            explanation:
              "Check before inserting `seen[x] = i` so an element cannot pair with itself.",
          },
          {
            line: "counts = [0] * 26",
            explanation:
              "Fixed-size frequency signature avoids O(k log k) sorting per word.",
          },
          {
            line: "groups[tuple(counts)].append(w)",
            explanation:
              "Lists are unhashable; converting to `tuple` makes the 26-int signature a valid dict key.",
          },
        ],
        complexityAnalysis: {
          time: "O(n) for Two Sum; O(n * k) for Group Anagrams",
          space: "O(n) for Two Sum; O(n * k) for Group Anagrams",
          explanation:
            "Each dict lookup and insert is O(1) average. Building a 26-element count tuple takes O(k + 26) = O(k) per word of length k.",
        },
        variants: [
          {
            name: "Bucket Sort by Frequency",
            description:
              "Index buckets `0..n` by frequency to extract Top K Frequent Elements in O(n) time instead of O(n log k).",
            exampleProblemId: 8,
          },
          {
            name: "Prefix & Suffix Products",
            description:
              "Store running left products in the output array and multiply by a scalar right product in a reverse pass for O(1) aux space.",
            exampleProblemId: 9,
          },
        ],
        edgeCases: [
          "Empty arrays or arrays with all identical elements (e.g., [0, 0, 0])",
          "Duplicate values in Two Sum ([3, 3], target=6) where checking before inserting is mandatory",
          "Negative numbers and zeros in Product of Array Except Self",
        ],
        commonMistakes: [
          {
            mistake:
              "Pre-populating `seen` before the loop and accidentally matching `i == seen[comp]`.",
            fix: "Check `comp in seen` first, then insert `seen[x] = i` in a single pass.",
          },
          {
            mistake:
              "Using division in Product of Array Except Self, which fails when zeros are present.",
            fix: "Compute prefix and suffix products cleanly without division.",
          },
        ],
        interviewTips: [
          "Mention hash collisions as worst-case O(n) theoretically, while noting O(1) average in practice.",
          "When asked to optimize space from O(n) to O(1), check for XOR, Gauss sum, or Boyer-Moore voting.",
        ],
        practiceBridge:
          "Problems 1-10 progress from basic set/map lookups (Contains Duplicate, Valid Anagram, Two Sum) to O(1)-space tricks (Majority Element, Missing Number) and signature/bucket/root patterns (Group Anagrams, Top K Frequent, Product Except Self, Longest Consecutive Sequence).",
        summaryTakeaways: [
          "Hash sets and dicts trade O(n) memory for O(1) average lookup.",
          "Convert frequency lists to tuples when grouping by character counts.",
          "Check-before-insert prevents self-pairing bugs.",
        ],
      },
    },
    topics: [
      {
        id: "p1-topic-hashing",
        phaseId: "phase-1",
        title: "Hash Sets, Maps & Frequency Counters",
        summary:
          "O(1) membership, complement lookups, and character/element frequency maps.",
        order: 1,
        estimatedMinutes: 30,
        resources: [
          {
            id: "p1-t1-gfg",
            title: "Array Data Structure Guide",
            url: "https://www.geeksforgeeks.org/dsa/array-data-structure-guide/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p1-sub-1", title: "Set deduplication & existence", order: 1 },
          { id: "p1-sub-2", title: "Complement hash map (Two Sum)", order: 2 },
          { id: "p1-sub-3", title: "Frequency counters & anagram keys", order: 3 },
        ],
      },
      {
        id: "p1-topic-linear",
        phaseId: "phase-1",
        title: "In-Place Linear Tricks & Bucket Sort",
        summary:
          "Boyer-Moore voting, XOR missing element, prefix/suffix products, and bucket-sorted frequencies.",
        order: 2,
        estimatedMinutes: 30,
        resources: [
          {
            id: "p1-t2-nc",
            title: "NeetCode: DSA for Beginners",
            url: "https://neetcode.io/courses/dsa-for-beginners/0",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
        subtopics: [
          { id: "p1-sub-4", title: "Boyer-Moore majority voting", order: 1 },
          { id: "p1-sub-5", title: "Bucket sort by frequency", order: 2 },
          { id: "p1-sub-6", title: "Sequence root detection", order: 3 },
        ],
      },
    ],
  },
  {
    id: "phase-2",
    order: 2,
    title: "Two Pointers",
    subtitle: "Opposite-End Convergence & Same-Direction Partitioning",
    summary:
      "Use two coordinated indices to eliminate nested loops on sorted arrays, palindromes, and in-place compaction in O(n) time and O(1) extra space.",
    estimatedWeeks: 1,
    visualizerId: "two-pointers",
    problemIds: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    resources: [
      {
        id: "p2-res-py-seq",
        title: "Python Sequence Types (list, tuple, range)",
        url: "https://docs.python.org/3/builtins/stdtypes.html#sequence-types-list-tuple-range",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p2-res-gfg",
        title: "Two Pointers Technique — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/two-pointers-technique/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "p2-res-nc",
        title: "NeetCode: Advanced Algorithms",
        url: "https://neetcode.io/courses/advanced-algorithms/0",
        kind: "neetcode",
        source: "NeetCode",
      },
    ],
    lesson: {
      id: "lesson-phase-2",
      phaseId: "phase-2",
      title: "Opposite-End & Same-Direction Two Pointers",
      visualizerId: "two-pointers",
      estimatedMinutes: 45,
      sections: {
        overview:
          "Two Pointers replaces an O(n^2) pair search with a linear O(n) sweep by maintaining two indices (`left`, `right` or `slow`, `fast`) whose monotonic movement never misses a valid solution. Opposite-end pointers exploit sorted order or symmetry; same-direction pointers partition or deduplicate arrays in place.",
        prerequisites: [
          "Phase 1: Arrays & Hashing",
          "Understanding of O(n log n) sorting when input is unsorted (e.g., 3Sum, 4Sum)",
        ],
        whenToUse: [
          "Array is sorted (or can be sorted) and you need pairs/triplets summing to a target",
          "Checking palindromes or comparing elements from both ends inward",
          "In-place deduplication or compaction (Move Zeroes, Remove Duplicates) with O(1) extra space",
        ],
        whenNotToUse: [
          "Unsorted array where original indices must be returned and sorting would lose them (use Hash Map instead)",
          "Contiguous subarray optimization without monotonicity (use Prefix Sum or Sliding Window)",
        ],
        coreInvariants: [
          "Opposite pointers (`l < r`): every step strictly increases `l` or decreases `r`, guaranteeing termination in <= n steps.",
          "In sorted 2-sum, if `nums[l] + nums[r] < target`, `nums[l]` cannot pair with any element <= `nums[r]`, so advancing `l` is lossless.",
          "Same-direction (`write`, `read`): all elements in `nums[0:write]` satisfy the kept invariant.",
        ],
        visualWalkthrough:
          "Dry Run — Two Sum II on nums = [1, 3, 4, 7, 11], target = 10:\n- l=0 (1), r=4 (11): sum=12 > 10 -> decrement r.\n- l=0 (1), r=3 (7): sum=8 < 10 -> increment l.\n- l=1 (3), r=3 (7): sum=10 == 10 -> return [2, 4] (1-indexed).",
        pythonTemplate: `def three_sum(nums: list[int]) -> list[list[int]]:
    nums.sort()
    res: list[list[int]] = []
    n = len(nums)

    for i in range(n - 2):
        if i > 0 and nums[i] == nums[i - 1]:
            continue
        if nums[i] > 0:
            break
        l, r = i + 1, n - 1
        while l < r:
            total = nums[i] + nums[l] + nums[r]
            if total < 0:
                l += 1
            elif total > 0:
                r -= 1
            else:
                res.append([nums[i], nums[l], nums[r]])
                l += 1
                r -= 1
                while l < r and nums[l] == nums[l - 1]:
                    l += 1
                while l < r and nums[r] == nums[r + 1]:
                    r -= 1
    return res`,
        templateAnnotations: [
          {
            line: "if i > 0 and nums[i] == nums[i - 1]: continue",
            explanation:
              "Skips duplicate anchor values so identical triplets are never emitted.",
          },
          {
            line: "if nums[i] > 0: break",
            explanation:
              "Early pruning: since the array is sorted, three positive numbers cannot sum to 0.",
          },
          {
            line: "while l < r and nums[l] == nums[l - 1]: l += 1",
            explanation:
              "Advances past duplicate left values after recording a valid triplet.",
          },
        ],
        complexityAnalysis: {
          time: "O(n^2) for 3Sum (O(n) for single Two Pointers pass)",
          space: "O(n) auxiliary for Timsort (O(1) for pointers alone)",
          explanation:
            "Sorting takes O(n log n), and each of the n anchors runs an O(n) opposite-pointer scan, yielding O(n^2) total.",
        },
        variants: [
          {
            name: "Greedy Opposite Pointers",
            description:
              "Move the shorter wall inward in Container With Most Water or the smaller max-height side in Trapping Rain Water.",
            exampleProblemId: 15,
          },
          {
            name: "Same-Direction Read/Write",
            description:
              "Maintain a `write` pointer for valid/non-zero elements while `read` scans forward.",
            exampleProblemId: 18,
          },
        ],
        edgeCases: [
          "Fewer than 2 or 3 elements in the input array",
          "All duplicate values (e.g., [0, 0, 0, 0]) requiring careful duplicate skipping",
          "Non-alphanumeric characters and mixed casing in Valid Palindrome",
        ],
        commonMistakes: [
          {
            mistake: "Using `while l <= r` when two distinct elements are required.",
            fix: "Use `while l < r` for pairs; only use `l <= r` when a single middle element is valid (e.g., Squares of a Sorted Array).",
          },
          {
            mistake:
              "Forgetting to skip duplicates on both `i` and `l`/`r` in 3Sum/4Sum.",
            fix: "Skip `nums[i] == nums[i - 1]` and advance `l`/`r` past equal neighbors after a match.",
          },
        ],
        interviewTips: [
          "State explicitly why moving one pointer cannot skip the optimal answer (the elimination proof).",
          "In Trapping Rain Water, explain how `left_max <= right_max` guarantees `left_max` is the true bottleneck for `left`.",
        ],
        practiceBridge:
          "Problems 11-20 cover opposite pointers (Valid Palindrome, Squares of a Sorted Array, Two Sum II), sorted k-sum (3Sum, 3Sum Closest, 4Sum), greedy height pointers (Container With Most Water, Trapping Rain Water), and same-direction writes (Remove Duplicates, Move Zeroes).",
        summaryTakeaways: [
          "Opposite pointers converge in O(n) when order or symmetry lets you safely discard one side.",
          "Same-direction slow/fast pointers compact arrays in O(1) space.",
          "Sort first when order is missing and indices are not needed.",
        ],
      },
    },
    topics: [
      {
        id: "p2-topic-opposite",
        phaseId: "phase-2",
        title: "Opposite-End Convergence & K-Sum",
        summary:
          "Sorted pair/triplet search, duplicate skipping, and greedy wall-shrinking.",
        order: 1,
        estimatedMinutes: 30,
        resources: [
          {
            id: "p2-t1-gfg",
            title: "Two Pointers Technique",
            url: "https://www.geeksforgeeks.org/dsa/two-pointers-technique/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p2-sub-1", title: "Palindrome & sorted pair convergence", order: 1 },
          { id: "p2-sub-2", title: "3Sum & 4Sum duplicate skipping", order: 2 },
          { id: "p2-sub-3", title: "Container & Trapping Rain Water proofs", order: 3 },
        ],
      },
      {
        id: "p2-topic-same-dir",
        phaseId: "phase-2",
        title: "Same-Direction Read/Write Pointers",
        summary: "In-place array deduplication and element partitioning in O(1) space.",
        order: 2,
        estimatedMinutes: 20,
        resources: [],
        subtopics: [
          { id: "p2-sub-4", title: "Slow/fast write-index invariant", order: 1 },
          {
            id: "p2-sub-5",
            title: "Preserving relative order while compacting",
            order: 2,
          },
        ],
      },
    ],
  },
  {
    id: "phase-3",
    order: 3,
    title: "Sliding Window",
    subtitle: "Fixed-Size Windows, Variable Shrink/Expand & Monotonic Deques",
    summary:
      "Maintain a contiguous subarray or substring state in O(n) time by incrementally adding the right endpoint and evicting the left endpoint instead of recomputing from scratch.",
    estimatedWeeks: 1,
    visualizerId: "sliding-window",
    problemIds: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
    resources: [
      {
        id: "p3-res-deque",
        title: "collections.deque — Python Docs",
        url: "https://docs.python.org/3/library/collections.html#collections.deque",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p3-res-cp-mono",
        title: "Minimum Stack / Minimum Queue — CP-Algorithms",
        url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "p3-res-gfg",
        title: "Window Sliding Technique — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/window-sliding-technique/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
    ],
    lesson: {
      id: "lesson-phase-3",
      phaseId: "phase-3",
      title: "Fixed & Variable Sliding Windows + Monotonic Deque",
      visualizerId: "sliding-window",
      estimatedMinutes: 50,
      sections: {
        overview:
          "Sliding Window optimizes contiguous subarray and substring problems from O(n^2) to O(n). Instead of restarting at every left index, keep a live window `[left, right]` and update incremental state (sum, frequency map, `have == need` counter, or monotonic deque) as `right` advances and `left` shrinks.",
        prerequisites: [
          "Phase 1: Frequency maps and dicts",
          "Phase 0: collections.deque O(1) append/popleft",
        ],
        whenToUse: [
          "Problem asks for longest, shortest, or count of contiguous subarrays/substrings",
          "Window validity is monotonic: expanding `right` can only increase counts/sums (non-negative numbers) and shrinking `left` restores validity",
          "Fixed-length k window aggregates (max average, anagram match, sliding window maximum)",
        ],
        whenNotToUse: [
          "Array contains negative numbers and you need an exact sum k (shrinking `left` is non-monotonic; use Prefix Sum + Hash Map)",
          "Subsequences (non-contiguous) are requested instead of subarrays/substrings",
        ],
        coreInvariants: [
          "Amortized O(n): `left` and `right` each move monotonically from `0` to `n - 1`, so each element enters and leaves the window at most once.",
          "Longest-valid template: expand `right`, shrink `left` while invalid, then update `best = max(best, right - left + 1)`.",
          "Shortest-valid template: expand `right`, and while valid, update `best = min(best, right - left + 1)` before shrinking `left`.",
        ],
        visualWalkthrough:
          "Dry Run — Longest Substring Without Repeating Characters on s = \"abcabcbb\":\n- r=0 ('a'): window=\"a\", best=1.\n- r=1 ('b'): window=\"ab\", best=2.\n- r=2 ('c'): window=\"abc\", best=3.\n- r=3 ('a'): duplicate 'a' -> jump l to last_seen['a']+1 = 1, window=\"bca\", best=3.\n- r=4 ('b'): jump l to 2, window=\"cab\", best=3.",
        pythonTemplate: `from collections import defaultdict

def min_window_substring(s: str, t: str) -> str:
    if not t or len(t) > len(s):
        return ""
    need: dict[str, int] = defaultdict(int)
    for ch in t:
        need[ch] += 1

    have, required = 0, len(need)
    window: dict[str, int] = defaultdict(int)
    best_len, best_l = float("inf"), 0
    l = 0

    for r, ch in enumerate(s):
        window[ch] += 1
        if ch in need and window[ch] == need[ch]:
            have += 1

        while have == required:
            if r - l + 1 < best_len:
                best_len = r - l + 1
                best_l = l
            left_ch = s[l]
            window[left_ch] -= 1
            if left_ch in need and window[left_ch] < need[left_ch]:
                have -= 1
            l += 1

    return "" if best_len == float("inf") else s[best_l : best_l + int(best_len)]`,
        templateAnnotations: [
          {
            line: "if ch in need and window[ch] == need[ch]: have += 1",
            explanation:
              "Tracks how many distinct required characters currently meet their target frequency in O(1).",
          },
          {
            line: "while have == required:",
            explanation:
              "Shrinks the valid window from the left to find the minimum-length match.",
          },
          {
            line: "if left_ch in need and window[left_ch] < need[left_ch]: have -= 1",
            explanation:
              "Decrements `have` only when a required character drops strictly below its target count.",
          },
        ],
        complexityAnalysis: {
          time: "O(m + n)",
          space: "O(k) where k is the distinct character alphabet size",
          explanation:
            "Building `need` takes O(n), and both `l` and `r` traverse `s` at most once in O(m) total operations.",
        },
        variants: [
          {
            name: "Fixed-Size Window (k)",
            description:
              "Once `r - l + 1 == k`, evaluate the window and slide `l += 1` by one step every iteration.",
            exampleProblemId: 22,
          },
          {
            name: "Monotonic Decreasing Deque",
            description:
              "Store indices in decreasing value order; pop smaller elements from the back and out-of-window indices from the front for O(1) window max.",
            exampleProblemId: 29,
          },
        ],
        edgeCases: [
          "Empty string or `k > len(nums)`",
          "Target string `t` longer than `s` or containing duplicate characters",
          "All elements valid so window never shrinks (`l` stays at 0)",
        ],
        commonMistakes: [
          {
            mistake:
              "Checking `window == need` dict equality on every step when alphabet size is unbounded.",
            fix: "Maintain a `have == required` counter so validity checks are O(1).",
          },
          {
            mistake:
              "Updating `best` outside the `while` loop for shortest-window problems.",
            fix: "For shortest-window, record `best` inside the `while valid:` loop before shrinking `l`.",
          },
        ],
        interviewTips: [
          "Explicitly distinguish fixed-window vs variable-window (longest vs shortest) before writing code.",
          "Explain why `left` never moves backward, proving O(n) amortized time.",
        ],
        practiceBridge:
          "Problems 21-30 span fixed windows (Maximum Average Subarray I, Permutation in String, Find All Anagrams), variable windows (Longest Substring Without Repeating, Character Replacement, Minimum Size Subarray Sum, Max Consecutive Ones III, Minimum Window Substring), and monotonic deque (Sliding Window Maximum).",
        summaryTakeaways: [
          "Sliding Window turns O(n^2) contiguous scans into O(n) via monotonic `left` and `right` pointers.",
          "Use `have == required` for O(1) frequency matching.",
          "Use a monotonic deque when the window needs O(1) max/min queries.",
        ],
      },
    },
    topics: [
      {
        id: "p3-topic-fixed-var",
        phaseId: "phase-3",
        title: "Fixed & Variable Sliding Windows",
        summary:
          "Constant-width windows and expand/shrink invariants for longest/shortest subarrays.",
        order: 1,
        estimatedMinutes: 30,
        resources: [
          {
            id: "p3-t1-gfg",
            title: "Window Sliding Technique",
            url: "https://www.geeksforgeeks.org/dsa/window-sliding-technique/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p3-sub-1", title: "Fixed-size window & rolling frequency", order: 1 },
          {
            id: "p3-sub-2",
            title: "Variable longest-valid vs shortest-valid templates",
            order: 2,
          },
        ],
      },
      {
        id: "p3-topic-deque",
        phaseId: "phase-3",
        title: "Monotonic Deque for Window Extrema",
        summary:
          "Maintaining decreasing/increasing indices in a deque for O(n) Sliding Window Maximum.",
        order: 2,
        estimatedMinutes: 20,
        resources: [
          {
            id: "p3-t2-cp",
            title: "Minimum Queue — CP-Algorithms",
            url: "https://cp-algorithms.com/data_structures/stack_queue_modification.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
        ],
        subtopics: [
          {
            id: "p3-sub-3",
            title: "Evicting stale front indices & dominated back indices",
            order: 1,
          },
        ],
      },
    ],
  },
  {
    id: "phase-4",
    order: 4,
    title: "Prefix Sum & Subarrays",
    subtitle: "1D/2D Prefix Sums, Hash-Map Subarray Counts & Kadane's Algorithm",
    summary:
      "Precompute cumulative sums for O(1) range queries, pair prefix sums with hash maps to count subarrays with negative numbers, and master Kadane's Algorithm for O(n) maximum contiguous subarray.",
    estimatedWeeks: 1,
    visualizerId: "prefix-sum",
    problemIds: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
    resources: [
      {
        id: "p4-res-accumulate",
        title: "itertools.accumulate — Python Docs",
        url: "https://docs.python.org/3/library/itertools.html#itertools.accumulate",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p4-res-gfg-prefix",
        title: "Prefix Sum Array — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/prefix-sum-array-implementation-applications-competitive-programming/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "p4-res-gfg-kadane",
        title: "Largest Sum Contiguous Subarray (Kadane's Algorithm)",
        url: "https://www.geeksforgeeks.org/dsa/largest-sum-contiguous-subarray/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
    ],
    lesson: {
      id: "lesson-phase-4",
      phaseId: "phase-4",
      title: "Prefix Sums, Prefix-Map Counting & Kadane's Algorithm",
      visualizerId: "prefix-sum",
      estimatedMinutes: 55,
      sections: {
        overview:
          "Prefix Sum turns any static range-sum query `sum(l..r)` into `prefix[r + 1] - prefix[l]` in O(1) time. When negative numbers break Sliding Window monotonicity, Prefix Sum + Hash Map counts subarrays with `prefix - k` in O(n). For maximum contiguous subarray sum, Kadane's Algorithm (visualizerId: `greedy`) solves in O(n) time and O(1) space what brute force takes O(n^2) or O(n^3) to check: at each element `x`, decide whether to extend the previous subarray (`curr + x`) or reset and start fresh at `x` (`curr = max(x, curr + x)`), updating `best = max(best, curr)`.",
        prerequisites: [
          "Phase 1: Hash maps (`dict` / `defaultdict`)",
          "Phase 3: Recognizing when negative numbers break Sliding Window",
        ],
        whenToUse: [
          "Repeated immutable range-sum queries on 1D arrays or 2D matrices",
          "Counting subarrays summing to `k` or divisible by `k` when negatives/zeros exist",
          "Finding the maximum (or minimum) contiguous subarray sum or product in O(n) time / O(1) space (Kadane's Algorithm)",
        ],
        whenNotToUse: [
          "Point updates interleaved with range queries (use Fenwick Tree or Segment Tree)",
          "All numbers are positive and you only need shortest/longest subarray >= k (Sliding Window uses O(1) space without a hash map)",
        ],
        coreInvariants: [
          "Prefix sum `P[i] = sum(nums[0..i-1])` with `P[0] = 0`, so `sum(nums[l..r]) = P[r + 1] - P[l]`.",
          "In Prefix Sum + Hash Map, seed `counts = {0: 1}` so subarrays starting at index 0 are counted.",
          "In Kadane's Algorithm, `curr` is the maximum sum of any non-empty subarray ending at the current index: `curr = max(x, curr + x)` (reset vs extend), and `best = max(best, curr)`.",
        ],
        visualWalkthrough:
          "Dry Run — Kadane's Algorithm on nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]:\nInit: curr = -2, best = -2 (handles all-negative arrays!).\n- x=1: max(1, -2+1)=1 (reset at idx 1), best=1\n- x=-3: max(-3, 1-3)=-2 (extend), best=1\n- x=4: max(4, -2+4)=4 (reset at idx 3), best=4\n- x=-1: max(-1, 4-1)=3 (extend), best=4\n- x=2: max(2, 3+2)=5 (extend), best=5\n- x=1: max(1, 5+1)=6 (extend), best=6 (subarray [4,-1,2,1])\n- x=-5: max(-5, 6-5)=1, best=6\n- x=4: max(4, 1+4)=5, best=6.\nResult: 6 in O(n) time, O(1) space.",
        pythonTemplate: `from collections import defaultdict

def kadane_with_indices(nums: list[int]) -> tuple[int, int, int]:
    curr = best = nums[0]
    start = best_start = best_end = 0

    for i in range(1, len(nums)):
        if nums[i] > curr + nums[i]:
            curr = nums[i]
            start = i
        else:
            curr += nums[i]

        if curr > best:
            best = curr
            best_start, best_end = start, i

    return best, best_start, best_end


def subarray_sum_equals_k(nums: list[int], k: int) -> int:
    prefix_counts: dict[int, int] = defaultdict(int)
    prefix_counts[0] = 1
    running = 0
    ans = 0
    for x in nums:
        running += x
        ans += prefix_counts[running - k]
        prefix_counts[running] += 1
    return ans`,
        templateAnnotations: [
          {
            line: "curr = best = nums[0]",
            explanation:
              "Initializes with `nums[0]` instead of `0` so all-negative arrays return the least-negative element rather than 0.",
          },
          {
            line: "if nums[i] > curr + nums[i]: curr = nums[i]; start = i",
            explanation:
              "Resets the subarray to start at `i` when extending a negative prefix would hurt the sum; otherwise extends.",
          },
          {
            line: "prefix_counts[0] = 1",
            explanation:
              "Seeds the empty prefix so a prefix equal to `k` (`running - k == 0`) is counted.",
          },
        ],
        complexityAnalysis: {
          time: "O(n) for both Kadane's Algorithm and Prefix Sum + Map",
          space: "O(1) for Kadane's; O(n) for Prefix Sum + Map",
          explanation:
            "Kadane's maintains only scalar running/best state in O(1) space, while Prefix Sum + Map stores up to n distinct prefix sums.",
        },
        variants: [
          {
            name: "Maximum Sum Circular Subarray",
            description:
              "Answer is `max(max_kadane, total_sum - min_kadane)` unless all elements are negative (`max_kadane < 0`), in which case return `max_kadane`.",
            exampleProblemId: 36,
          },
          {
            name: "Maximum Product Subarray",
            description:
              "Track both `curr_max` and `curr_min` at each step because multiplying by a negative flips the minimum product into the maximum.",
            exampleProblemId: 37,
          },
          {
            name: "2D Prefix Sum",
            description:
              "Inclusion-exclusion `P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1]` answers submatrix sums in O(1).",
            exampleProblemId: 39,
          },
        ],
        edgeCases: [
          "All-negative array (e.g., [-5, -2, -9]) in Kadane's Algorithm — must return -2, not 0",
          "Circular wrap-around when all elements are negative (`total - min_kadane == 0` would wrongly pick an empty subarray)",
          "Negative modulo remainders in Subarray Sums Divisible by K (Python `% k` is always non-negative for `k > 0`)",
        ],
        commonMistakes: [
          {
            mistake:
              "Initializing `best = 0` in Kadane's Algorithm, failing on all-negative inputs.",
            fix: "Always initialize `curr = best = nums[0]` and loop from index `1`.",
          },
          {
            mistake:
              "Forgetting `prefix_counts[0] = 1` before iterating in Subarray Sum Equals K.",
            fix: "Always seed `0: 1` (or `0: -1` for longest-length variants like Contiguous Array).",
          },
        ],
        interviewTips: [
          "When asked for Kadane's, explain why brute force is O(n^2)/O(n^3), then state the recurrence `curr = max(x, curr + x)` and how you return the actual `[best_start, best_end]` indices.",
          "Mention the Maximum Sum Circular Subarray follow-up (`total - min_subarray`) proactively.",
        ],
        practiceBridge:
          "Problems 31-40 cover 1D prefix sums (Running Sum, Range Sum Query, Pivot Index), prefix+map (Subarray Sum Equals K, Contiguous Array, Subarray Sums Divisible by K), Kadane's Algorithm and product variants (Maximum Subarray, Maximum Product Subarray, Subarray Product Less Than K), and 2D Prefix Sum.",
        summaryTakeaways: [
          "Prefix sums answer static range queries in O(1) after O(n) precomputation.",
          "Seed `prefix_counts[0] = 1` when counting subarrays via `running - k`.",
          "Kadane's Algorithm solves max contiguous subarray in O(n) time, O(1) space; initialize with `nums[0]` for all-negative safety.",
        ],
      },
    },
    topics: [
      {
        id: "p4-topic-prefix-1d-2d",
        phaseId: "phase-4",
        title: "1D/2D Prefix Sums & Hash-Map Counting",
        summary:
          "Static range sum queries, inclusion-exclusion on 2D grids, and prefix+map subarray counting.",
        order: 1,
        estimatedMinutes: 25,
        resources: [
          {
            id: "p4-t1-gfg",
            title: "Prefix Sum Array — GeeksforGeeks",
            url: "https://www.geeksforgeeks.org/dsa/prefix-sum-array-implementation-applications-competitive-programming/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p4-sub-1", title: "1D & 2D prefix sum inclusion-exclusion", order: 1 },
          {
            id: "p4-sub-2",
            title: "Prefix sum + hash map & modulo remainders",
            order: 2,
          },
        ],
      },
      {
        id: "p4-topic-kadane",
        phaseId: "phase-4",
        title: "Kadane's Algorithm & Subarray Extrema",
        summary:
          "Why O(n^2)/O(n^3) brute force fails, extend-vs-reset decision, global max, all-negative handling, returning actual subarray indices, O(n)/O(1) proof, and Maximum Sum Circular Subarray variation.",
        order: 2,
        estimatedMinutes: 30,
        visualizerId: "greedy",
        resources: [
          {
            id: "p4-t2-gfg",
            title: "Largest Sum Contiguous Subarray (Kadane's Algorithm)",
            url: "https://www.geeksforgeeks.org/dsa/largest-sum-contiguous-subarray/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p4-sub-3", title: "Extend vs reset decision & global max", order: 1 },
          {
            id: "p4-sub-4",
            title: "All-negative arrays & returning actual subarray",
            order: 2,
          },
          {
            id: "p4-sub-5",
            title: "Maximum Sum Circular Subarray & max/min product",
            order: 3,
          },
        ],
      },
    ],
  },
  {
    id: "phase-5",
    order: 5,
    title: "Binary Search",
    subtitle: "Boundary Search, Rotated Arrays & Binary Search on Answer",
    summary:
      "Halve a monotonic search space in O(log n) steps across sorted arrays, rotated arrays, 2D matrices, and implicit feasibility predicates (Binary Search on Answer).",
    estimatedWeeks: 1,
    visualizerId: "binary-search",
    problemIds: [41, 42, 43, 44, 45, 46, 47, 48, 49, 50],
    resources: [
      {
        id: "p5-res-bisect-l",
        title: "bisect.bisect_left — Python Docs",
        url: "https://docs.python.org/3/library/bisect.html#bisect.bisect_left",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p5-res-cp",
        title: "Binary Search — CP-Algorithms",
        url: "https://cp-algorithms.com/num_methods/binary_search.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "p5-res-gfg",
        title: "Binary Search — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/binary-search/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "p5-res-mit",
        title: "MIT 6.046J Lecture 2 Notes",
        url: "https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-2-notes/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
    lesson: {
      id: "lesson-phase-5",
      phaseId: "phase-5",
      title: "Lower/Upper Bound, Rotated Arrays & Binary Search on Answer",
      visualizerId: "binary-search",
      estimatedMinutes: 50,
      sections: {
        overview:
          "Binary Search applies whenever a predicate `feasible(x)` is monotonic (`False, False, ..., True, True`). Beyond finding an exact element in a sorted list, its highest-leverage interview form is Binary Search on Answer: search over the numeric answer range `[low, high]` (e.g., eating speed `1..max(piles)` or max subarray sum `max(nums)..sum(nums)`) and test feasibility in O(n) per step.",
        prerequisites: [
          "Phase 0: O(log n) complexity and integer division `//`",
          "Basic array indexing",
        ],
        whenToUse: [
          "Input is sorted, partially sorted (rotated), or a row-sorted 2D matrix",
          "Optimization asks for 'minimum possible maximum' or 'minimum capacity/speed' with a monotonic `can_finish(mid)` check (Binary Search on Answer)",
        ],
        whenNotToUse: [
          "Unsorted data without any monotonic predicate",
          "Linked lists where random access `mid` takes O(n) instead of O(1)",
        ],
        coreInvariants: [
          "Closed interval `[l, r]` (`while l <= r`): shrink with `l = mid + 1` or `r = mid - 1` so the interval strictly shrinks every iteration.",
          "Lower-bound invariant: `l` always stays at or left of the first `True` index, while `r` moves to `mid - 1` (or `r = mid` in half-open `[l, r)`).",
          "In Binary Search on Answer, if `feasible(mid)` is `True`, record `ans = mid` and search left (`r = mid - 1`) to minimize.",
        ],
        visualWalkthrough:
          "Dry Run — Koko Eating Bananas (Binary Search on Answer), piles = [3, 6, 7, 11], h = 8:\nSearch space [1, 11]:\n- mid=6: hours = ceil(3/6)+ceil(6/6)+ceil(7/6)+ceil(11/6) = 1+1+2+2 = 6 <= 8 -> feasible! ans=6, r=5.\n- mid=3: hours = 1+2+3+4 = 10 > 8 -> too slow, l=4.\n- mid=4: hours = 1+2+2+3 = 8 <= 8 -> feasible! ans=4, r=3.\nLoop ends (l=4 > r=3). Return 4.",
        pythonTemplate: `def min_eating_speed(piles: list[int], h: int) -> int:
    def can_finish(speed: int) -> bool:
        hours = 0
        for p in piles:
            hours += (p + speed - 1) // speed
        return hours <= h

    l, r = 1, max(piles)
    ans = r
    while l <= r:
        mid = l + (r - l) // 2
        if can_finish(mid):
            ans = mid
            r = mid - 1
        else:
            l = mid + 1
    return ans`,
        templateAnnotations: [
          {
            line: "hours += (p + speed - 1) // speed",
            explanation:
              "Exact integer ceiling division without floating-point precision issues.",
          },
          {
            line: "l, r = 1, max(piles)",
            explanation:
              "Tight monotonic answer bounds: speed cannot be 0 and never needs to exceed max(piles).",
          },
          {
            line: "if can_finish(mid): ans = mid; r = mid - 1",
            explanation:
              "When `mid` works, save it and search smaller speeds to find the minimum feasible answer.",
          },
        ],
        complexityAnalysis: {
          time: "O(n log M) where M = max(piles) (O(log n) for standard array search)",
          space: "O(1)",
          explanation:
            "The answer space `[1, M]` halves `O(log M)` times, and each `can_finish` check scans `n` piles in `O(n)`.",
        },
        variants: [
          {
            name: "Lower Bound / First & Last Position",
            description:
              "Find leftmost `nums[mid] >= target` and rightmost `nums[mid] <= target` via two binary searches.",
            exampleProblemId: 44,
          },
          {
            name: "Rotated Sorted Array",
            description:
              "At any `mid`, at least one half `[l..mid]` or `[mid..r]` is strictly sorted; check if `target` lies inside the sorted half.",
            exampleProblemId: 45,
          },
        ],
        edgeCases: [
          "Single-element array `[x]` or target smaller than `nums[0]` / larger than `nums[-1]`",
          "Rotated array that is not rotated at all (0 shifts)",
          "Tight bounds in Binary Search on Answer (e.g., `low = max(nums)` in Split Array Largest Sum)",
        ],
        commonMistakes: [
          {
            mistake:
              "Infinite loop when using `l = mid` with `mid = (l + r) // 2` on a 2-element range.",
            fix: "Use `[l, r]` with `mid ± 1` and an `ans` variable, or use half-open `[l, r)` with `r = mid` and `l = mid + 1`.",
          },
          {
            mistake: "Setting `low = 0` in Koko Eating Bananas and dividing by zero.",
            fix: "Always verify the minimum valid answer bound (`low = 1`).",
          },
        ],
        interviewTips: [
          "State the exact search space `[low, high]`, the loop condition, and the monotonic predicate before coding.",
          "Prefer integer ceiling `(a + b - 1) // b` over `math.ceil(a / b)`.",
        ],
        practiceBridge:
          "Problems 41-50 move from classic & boundary search (Binary Search, Search Insert Position, Guess Number, First and Last Position) to rotated/2D search (Search in Rotated Sorted Array, Find Min, Search a 2D Matrix) and Binary Search on Answer / Partition (Koko Eating Bananas, Median of Two Sorted Arrays, Split Array Largest Sum).",
        summaryTakeaways: [
          "Binary search works on any monotonic `False -> True` predicate, not just sorted arrays.",
          "Binary Search on Answer pairs O(log range) outer search with an O(n) feasibility check.",
          "Stick to one bug-free template (`l <= r` with `mid ± 1`).",
        ],
      },
    },
    topics: [
      {
        id: "p5-topic-classic-rotated",
        phaseId: "phase-5",
        title: "Classic, Boundary & Rotated Binary Search",
        summary:
          "Lower/upper bounds, rotated sorted arrays, and flattened 2D matrix search.",
        order: 1,
        estimatedMinutes: 25,
        resources: [
          {
            id: "p5-t1-cp",
            title: "Binary Search — CP-Algorithms",
            url: "https://cp-algorithms.com/num_methods/binary_search.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
        ],
        subtopics: [
          { id: "p5-sub-1", title: "Exact match vs lower_bound / upper_bound", order: 1 },
          {
            id: "p5-sub-2",
            title: "Identifying the sorted half in rotated arrays",
            order: 2,
          },
        ],
      },
      {
        id: "p5-topic-on-answer",
        phaseId: "phase-5",
        title: "Binary Search on Answer",
        summary:
          "Formulating monotonic feasibility predicates over `[min_ans, max_ans]` ranges.",
        order: 2,
        estimatedMinutes: 25,
        resources: [
          {
            id: "p5-t2-gfg",
            title: "Binary Search — GeeksforGeeks",
            url: "https://www.geeksforgeeks.org/dsa/binary-search/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          {
            id: "p5-sub-3",
            title: "Designing `feasible(mid)` & tight `[low, high]` bounds",
            order: 1,
          },
          { id: "p5-sub-4", title: "Minimax capacity & partition problems", order: 2 },
        ],
      },
    ],
  },
  {
    id: "phase-6",
    order: 6,
    title: "Sorting & Intervals",
    subtitle: "Interval Merging, Greedy End-Sorting, Sweep Line & Custom Comparators",
    summary:
      "Sort intervals by start or end time to merge overlaps, minimize removals, schedule meeting rooms with sweep lines or min-heaps, and master custom comparator sorting.",
    estimatedWeeks: 1,
    visualizerId: "sorting-intervals",
    problemIds: [51, 52, 53, 54, 55, 56, 57, 58, 59, 60],
    resources: [
      {
        id: "p6-res-sort-howto",
        title: "Sorting HOW TO — Python Docs",
        url: "https://docs.python.org/3/howto/sorting.html",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p6-res-cmp",
        title: "functools.cmp_to_key — Python Docs",
        url: "https://docs.python.org/3/library/functools.html#functools.cmp_to_key",
        kind: "python_docs",
        source: "Python Docs",
      },
      {
        id: "p6-res-gfg-int",
        title: "Interval and Range Manipulation — GeeksforGeeks",
        url: "https://www.geeksforgeeks.org/dsa/coding-problems-on-interval-and-range-manipulation/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "p6-res-mit3",
        title: "MIT 6.006 Lecture 3: Sorting",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec3/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
    lesson: {
      id: "lesson-phase-6",
      phaseId: "phase-6",
      title: "Interval Merging, Greedy End-Sorting & Custom Comparators",
      visualizerId: "sorting-intervals",
      estimatedMinutes: 50,
      sections: {
        overview:
          "Sorting imposes structure on unordered inputs in O(n log n) time. For intervals `[start, end]`, choosing the right sort key unlocks the whole problem: sort by `start` to merge overlapping intervals or run sweep-line room counts, and sort by `end` when greedily maximizing non-overlapping intervals.",
        prerequisites: [
          "Phase 0: Timsort O(n log n) and heapq min-heap",
          "Phase 2: Backward merge pointers",
        ],
        whenToUse: [
          "Overlapping ranges `[start, end]` need merging, counting, or intersection",
          "Scheduling problems asking for minimum rooms (sweep line / min-heap) or minimum removals (sort by end)",
          "Custom ordering rules like Largest Number (`a + b > b + a`) or 3-way partitioning (Sort Colors)",
        ],
        whenNotToUse: [
          "Dynamic online interval insertions and point queries requiring O(log n) per update (use Interval Tree / Segment Tree)",
        ],
        coreInvariants: [
          "Two closed intervals `[s1, e1]` and `[s2, e2]` (with `s1 <= s2`) overlap iff `s2 <= e1` (use `<` if touching endpoints do not conflict, as in Meeting Rooms).",
          "In Greedy End-Sorting, keeping the interval with the smallest `end` leaves the maximum remaining timeline for future intervals.",
          "In Meeting Rooms II min-heap, the heap stores end times of active rooms; its size equals concurrent rooms.",
        ],
        visualWalkthrough:
          "Dry Run — Merge Intervals on [[1,3], [2,6], [8,10], [15,18]]:\nSorted by start: [[1,3], [2,6], [8,10], [15,18]].\n- res = [[1,3]]\n- [2,6]: 2 <= 3 (overlap) -> merge to [1, max(3,6)] = [1,6].\n- [8,10]: 8 > 6 (disjoint) -> append [8,10].\n- [15,18]: 15 > 10 (disjoint) -> append [15,18].\nResult: [[1,6], [8,10], [15,18]].",
        pythonTemplate: `def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:
    intervals.sort(key=lambda x: x[0])
    merged: list[list[int]] = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged


def erase_overlap_intervals(intervals: list[list[int]]) -> int:
    intervals.sort(key=lambda x: x[1])
    removals = 0
    prev_end = intervals[0][1]
    for start, end in intervals[1:]:
        if start < prev_end:
            removals += 1
        else:
            prev_end = end
    return removals`,
        templateAnnotations: [
          {
            line: "intervals.sort(key=lambda x: x[0])",
            explanation:
              "Sorts by start time so any overlapping interval is adjacent to `merged[-1]`.",
          },
          {
            line: "merged[-1][1] = max(merged[-1][1], end)",
            explanation:
              "Handles nested intervals like `[1, 10]` followed by `[2, 5]` without shrinking `end`.",
          },
          {
            line: "intervals.sort(key=lambda x: x[1])",
            explanation:
              "Greedy choice: sorting by earliest end time maximizes non-overlapping intervals kept.",
          },
        ],
        complexityAnalysis: {
          time: "O(n log n)",
          space: "O(n) for Timsort and output",
          explanation:
            "Sorting dominates at O(n log n); the subsequent linear scan runs in O(n).",
        },
        variants: [
          {
            name: "Sweep Line / Min-Heap",
            description:
              "Sort meetings by start time and track active end times in a min-heap (or separate sorted `starts` and `ends` arrays).",
            exampleProblemId: 56,
          },
          {
            name: "Dutch National Flag (3-Way Partition)",
            description:
              "Maintain `low`, `mid`, `high` pointers to sort `{0, 1, 2}` in one O(n) pass and O(1) space.",
            exampleProblemId: 59,
          },
        ],
        edgeCases: [
          "Single interval `[[1, 4]]` or nested interval `[[1, 10], [2, 3]]`",
          "Touching endpoints (`[1, 2]` and `[2, 3]`): overlap in Merge Intervals (`<=`), disjoint in Meeting Rooms (`<`)",
          "All zeros `['0', '0']` in Largest Number returning `'0'` instead of `'00'`",
        ],
        commonMistakes: [
          {
            mistake:
              "Assigning `merged[-1][1] = end` instead of `max(merged[-1][1], end)`.",
            fix: "Always take `max` so a shorter nested interval never truncates a longer enclosing interval.",
          },
          {
            mistake:
              "Sorting by start time in Non-overlapping Intervals without greedy end replacement.",
            fix: "Sort by end time (`x[1]`) directly for the cleanest greedy proof.",
          },
        ],
        interviewTips: [
          "Clarify immediately whether touching endpoints `[1, 2]` and `[2, 3]` count as overlapping.",
          "Draw intervals on a 1D timeline to verify your `<=` vs `<` boundary condition.",
        ],
        practiceBridge:
          "Problems 51-60 cover merging (Merge Sorted Array, Merge Intervals, Insert Interval), greedy end-sorting (Non-overlapping Intervals, Minimum Arrows), scheduling (Meeting Rooms, Meeting Rooms II, Minimum Interval to Include Each Query), and custom sorting (Sort Colors, Largest Number).",
        summaryTakeaways: [
          "Sort by `start` to merge intervals; sort by `end` to maximize non-overlapping intervals.",
          "Check touching-endpoint rules (`<=` vs `<`) on every interval problem.",
          "Sweep line or min-heap solves concurrent interval counting in O(n log n).",
        ],
      },
    },
    topics: [
      {
        id: "p6-topic-intervals",
        phaseId: "phase-6",
        title: "Interval Merging, Scheduling & Sweep Line",
        summary:
          "Start-time merging, greedy end-time selection, and min-heap room counting.",
        order: 1,
        estimatedMinutes: 30,
        resources: [
          {
            id: "p6-t1-gfg",
            title: "Interval and Range Manipulation",
            url: "https://www.geeksforgeeks.org/dsa/coding-problems-on-interval-and-range-manipulation/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
        subtopics: [
          { id: "p6-sub-1", title: "Merge & insert interval patterns", order: 1 },
          {
            id: "p6-sub-2",
            title: "Greedy sort-by-end vs sweep-line min-heap",
            order: 2,
          },
        ],
      },
      {
        id: "p6-topic-sorting",
        phaseId: "phase-6",
        title: "Custom Comparators & In-Place Partitioning",
        summary:
          "Python `cmp_to_key`, Dutch National Flag 3-way partition, and backward merge.",
        order: 2,
        estimatedMinutes: 20,
        resources: [
          {
            id: "p6-t2-py",
            title: "Sorting HOW TO — Python Docs",
            url: "https://docs.python.org/3/howto/sorting.html",
            kind: "python_docs",
            source: "Python Docs",
          },
        ],
        subtopics: [
          {
            id: "p6-sub-3",
            title: "3-way Dutch National Flag & backward merge",
            order: 1,
          },
          { id: "p6-sub-4", title: "Custom comparators with cmp_to_key", order: 2 },
        ],
      },
    ],
  },
];

export const dsaProblems1To60: DSAProblem[] = [
  // Phase 1 (1-10): Arrays & Hashing
  {
    id: 1,
    slug: "contains-duplicate",
    title: "Contains Duplicate",
    phaseOrder: 1,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/contains-duplicate/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Hash Set",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Can you track seen elements in O(1) per lookup?",
      "Stop early as soon as a repeated value appears.",
    ],
    keyInsight:
      "Insert each element into a hash set and return True the moment `x in seen`.",
    approachSteps: [
      "Initialize an empty `seen = set()`.",
      "Iterate through `nums`; if `x in seen`, return `True`.",
      "Add `x` to `seen` and return `False` if the loop completes.",
    ],
    relatedProblemIds: [2, 3],
    resources: [],
  },
  {
    id: 2,
    slug: "valid-anagram",
    title: "Valid Anagram",
    phaseOrder: 1,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/valid-anagram/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Frequency Counter",
    optimalTime: "O(n)",
    optimalSpace: "O(1) (26 letters; O(k) Unicode)",
    hints: [
      "Anagrams have identical lengths and identical character frequencies.",
      "Increment for `s` and decrement for `t`.",
    ],
    keyInsight:
      "Two strings are anagrams iff their character frequency histograms match.",
    approachSteps: [
      "If `len(s) != len(t)`, return `False`.",
      "Count characters in `s` using `Counter(s)` or a 26-int array.",
      "Subtract counts for `t` and verify all counts return to zero.",
    ],
    relatedProblemIds: [1, 7],
    resources: [],
  },
  {
    id: 3,
    slug: "two-sum",
    title: "Two Sum",
    phaseOrder: 1,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/two-sum/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Hash Map",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "For each `x`, you need `target - x`.",
      "Store `value -> index` in a dict as you scan.",
    ],
    keyInsight:
      "Check if `target - x` is already in `seen` before inserting `seen[x] = i`.",
    approachSteps: [
      "Create `seen = {}` mapping value to index.",
      "For `(i, x)` in `enumerate(nums)`, compute `comp = target - x`.",
      "If `comp in seen`, return `[seen[comp], i]`; else set `seen[x] = i`.",
    ],
    relatedProblemIds: [13, 14],
    resources: [],
  },
  {
    id: 4,
    slug: "majority-element",
    title: "Majority Element",
    phaseOrder: 1,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/majority-element/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Boyer-Moore Voting",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Pairing two different elements cancels both without changing the strict majority.",
      "Track a candidate and a balance counter.",
    ],
    keyInsight:
      "Boyer-Moore voting maintains a candidate and increments/decrements count in O(1) space.",
    approachSteps: [
      "Initialize `candidate = 0`, `count = 0`.",
      "When `count == 0`, set `candidate = x`.",
      "Add `+1` if `x == candidate` else `-1`; return `candidate`.",
    ],
    relatedProblemIds: [1, 5],
    resources: [],
  },
  {
    id: 5,
    slug: "missing-number",
    title: "Missing Number",
    phaseOrder: 1,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/missing-number/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Bitwise XOR / Gauss Sum",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "`x ^ x == 0` and `x ^ 0 == x`.",
      "Alternatively subtract `sum(nums)` from `n * (n + 1) // 2`.",
    ],
    keyInsight:
      "XOR all indices `0..n` with all values in `nums`; every present number cancels out.",
    approachSteps: [
      "Initialize `ans = len(nums)`.",
      "For `i, x` in `enumerate(nums)`, compute `ans ^= i ^ x`.",
      "Return `ans`.",
    ],
    relatedProblemIds: [4, 10],
    resources: [],
  },
  {
    id: 6,
    slug: "intersection-of-two-arrays-ii",
    title: "Intersection of Two Arrays II",
    phaseOrder: 1,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/intersection-of-two-arrays-ii/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Frequency Counter",
    optimalTime: "O(m + n)",
    optimalSpace: "O(min(m, n))",
    hints: [
      "Build the frequency map on the smaller array to minimize space.",
      "Decrement counts as you match elements from the other array.",
    ],
    keyInsight:
      "Count the smaller array with `Counter`, then emit each matching element from the larger array while `count > 0`.",
    approachSteps: [
      "Swap so `nums1` is the shorter array.",
      "Build `freq = Counter(nums1)`.",
      "Scan `nums2`: if `freq[x] > 0`, append `x` to `res` and decrement `freq[x]`.",
    ],
    relatedProblemIds: [2, 8],
    resources: [],
  },
  {
    id: 7,
    slug: "group-anagrams",
    title: "Group Anagrams",
    phaseOrder: 1,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/group-anagrams/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Hash Map + Count Tuple Key",
    optimalTime: "O(n * k)",
    optimalSpace: "O(n * k)",
    hints: [
      "What canonical key is identical for all anagrams?",
      "A 26-element count tuple avoids O(k log k) sorting.",
    ],
    keyInsight:
      "Map each string to a 26-int frequency tuple `(c0, ..., c25)` and group in a `defaultdict(list)`.",
    approachSteps: [
      "Initialize `groups = defaultdict(list)`.",
      "For each word, count 26 lowercase letters into `counts = [0] * 26`.",
      "Append word to `groups[tuple(counts)]` and return `list(groups.values())`.",
    ],
    relatedProblemIds: [2, 27],
    resources: [],
  },
  {
    id: 8,
    slug: "top-k-frequent-elements",
    title: "Top K Frequent Elements",
    phaseOrder: 1,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/top-k-frequent-elements/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Hash Map + Bucket Sort",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Frequencies are bounded by `1..n`.",
      "Use an array of `n + 1` frequency buckets instead of sorting.",
    ],
    keyInsight:
      "Bucket elements by their frequency `1..n`, then collect from the highest bucket down until `k` items are gathered.",
    approachSteps: [
      "Count frequencies with `Counter(nums)`.",
      "Create `buckets = [[] for _ in range(len(nums) + 1)]` and place each `num` into `buckets[freq]`.",
      "Iterate `freq` from `len(nums)` down to `1`, collecting until `len(res) == k`.",
    ],
    relatedProblemIds: [6, 7],
    resources: [],
  },
  {
    id: 9,
    slug: "product-of-array-except-self",
    title: "Product of Array Except Self",
    phaseOrder: 1,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/product-of-array-except-self/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Prefix & Suffix Products",
    optimalTime: "O(n)",
    optimalSpace: "O(1) aux (excl. output)",
    hints: [
      "Division is forbidden and fails on zeros.",
      "Multiply left-prefix product and right-suffix product in two passes.",
    ],
    keyInsight:
      "Store prefix products in `res`, then sweep right-to-left multiplying by a running `suffix` scalar.",
    approachSteps: [
      "Initialize `res = [1] * len(nums)` and `prefix = 1`.",
      "Forward pass: `res[i] = prefix; prefix *= nums[i]`.",
      "Backward pass with `suffix = 1`: `res[i] *= suffix; suffix *= nums[i]`.",
    ],
    relatedProblemIds: [31, 32],
    resources: [],
  },
  {
    id: 10,
    slug: "longest-consecutive-sequence",
    title: "Longest Consecutive Sequence",
    phaseOrder: 1,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/longest-consecutive-sequence/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Hash Set Sequence Roots",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Sorting takes O(n log n); how can you do O(n)?",
      "Only start counting a streak from `x` if `x - 1` is NOT in the set.",
    ],
    keyInsight:
      "Iterate over `num_set` and expand upward only from sequence roots (`x - 1 not in num_set`), visiting each node O(1) times.",
    approachSteps: [
      "Convert `nums` to `num_set = set(nums)`.",
      "For `x` in `num_set`, skip if `x - 1 in num_set`.",
      "Otherwise count `y = x + 1, x + 2, ...` while `y in num_set` and update `best`.",
    ],
    relatedProblemIds: [1, 5],
    resources: [],
  },

  // Phase 2 (11-20): Two Pointers
  {
    id: 11,
    slug: "valid-palindrome",
    title: "Valid Palindrome",
    phaseOrder: 2,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/valid-palindrome/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Opposite Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Skip non-alphanumeric characters with `isalnum()`.",
      "Compare lowercased characters from both ends.",
    ],
    keyInsight:
      "Move `l` and `r` inward, skipping non-alphanumeric characters, and verify `s[l].lower() == s[r].lower()`.",
    approachSteps: [
      "Set `l = 0, r = len(s) - 1`.",
      "While `l < r`: advance `l` past non-alphanumeric, retreat `r` past non-alphanumeric.",
      "If `s[l].lower() != s[r].lower()`, return `False`; else `l += 1, r -= 1`.",
    ],
    relatedProblemIds: [12, 13],
    resources: [],
  },
  {
    id: 12,
    slug: "squares-of-a-sorted-array",
    title: "Squares of a Sorted Array",
    phaseOrder: 2,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/squares-of-a-sorted-array/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Opposite Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(n) (output; O(1) aux)",
    hints: [
      "The largest square must come from either the leftmost negative or rightmost positive.",
      "Fill the result array from back to front.",
    ],
    keyInsight:
      "Compare `abs(nums[l])` and `abs(nums[r])` and write the larger square at index `pos` from `n - 1` down to `0`.",
    approachSteps: [
      "Allocate `res = [0] * n`, set `l = 0, r = n - 1, pos = n - 1`.",
      "While `l <= r`: pick the endpoint with larger `abs`, write its square at `res[pos]`, and move that pointer.",
      "Decrement `pos` each step and return `res`.",
    ],
    relatedProblemIds: [11, 51],
    resources: [],
  },
  {
    id: 13,
    slug: "two-sum-ii-input-array-is-sorted",
    title: "Two Sum II",
    phaseOrder: 2,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Opposite Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "The array is already sorted.",
      "If `numbers[l] + numbers[r]` is too small, only increasing `l` can increase the sum.",
    ],
    keyInsight:
      "Converge `l` and `r` from both ends in O(1) space, returning 1-indexed `[l + 1, r + 1]`.",
    approachSteps: [
      "Initialize `l = 0, r = len(numbers) - 1`.",
      "Compute `s = numbers[l] + numbers[r]`.",
      "If `s < target`: `l += 1`; if `s > target`: `r -= 1`; else return `[l + 1, r + 1]`.",
    ],
    relatedProblemIds: [3, 14],
    resources: [],
  },
  {
    id: 14,
    slug: "3sum",
    title: "3Sum",
    phaseOrder: 2,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/3sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Two Pointers",
    optimalTime: "O(n^2)",
    optimalSpace: "O(n) (Timsort; excl. output)",
    hints: [
      "Sort `nums` first so you can use Two Sum II for each fixed `nums[i]`.",
      "Skip duplicate values for `i`, `l`, and `r`.",
    ],
    keyInsight:
      "Fix `nums[i]`, run opposite two pointers on `[i + 1, n - 1]`, and skip equal adjacent values to avoid duplicate triplets.",
    approachSteps: [
      "Sort `nums`.",
      "Loop `i` from `0` to `n - 3`, skipping if `i > 0 and nums[i] == nums[i - 1]`.",
      "Run `l, r = i + 1, n - 1` searching for `-nums[i]` and advance past duplicates on match.",
    ],
    relatedProblemIds: [13, 16, 20],
    resources: [],
  },
  {
    id: 15,
    slug: "container-with-most-water",
    title: "Container With Most Water",
    phaseOrder: 2,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/container-with-most-water/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Area is `min(h[l], h[r]) * (r - l)`.",
      "Moving the taller wall inward can only shrink width without increasing height.",
    ],
    keyInsight:
      "Always move the pointer at the shorter height inward because width shrinks and only a taller shorter-wall can improve area.",
    approachSteps: [
      "Set `l = 0, r = len(height) - 1, best = 0`.",
      "Update `best = max(best, min(height[l], height[r]) * (r - l))`.",
      "If `height[l] < height[r]`: `l += 1`; else `r -= 1`.",
    ],
    relatedProblemIds: [19, 13],
    resources: [],
  },
  {
    id: 16,
    slug: "3sum-closest",
    title: "3Sum Closest",
    phaseOrder: 2,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/3sum-closest/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Two Pointers",
    optimalTime: "O(n^2)",
    optimalSpace: "O(n) (Timsort; O(1) ptrs)",
    hints: [
      "Same structure as 3Sum, but track `abs(total - target)`.",
      "Return immediately if `total == target`.",
    ],
    keyInsight:
      "Sort `nums` and for each anchor `i`, steer `l` and `r` toward `target` while maintaining the closest sum seen.",
    approachSteps: [
      "Sort `nums`; initialize `closest = nums[0] + nums[1] + nums[2]`.",
      "For `i` in `range(n - 2)`, run `l = i + 1, r = n - 1`.",
      "Update `closest` whenever `abs(total - target) < abs(closest - target)` and adjust `l`/`r`.",
    ],
    relatedProblemIds: [14, 20],
    resources: [],
  },
  {
    id: 17,
    slug: "remove-duplicates-from-sorted-array",
    title: "Remove Duplicates from Sorted Array",
    phaseOrder: 2,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/remove-duplicates-from-sorted-array/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Same-Direction Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Since the array is sorted, duplicates are adjacent.",
      "Keep a `write` index for the next unique slot.",
    ],
    keyInsight:
      "Write `nums[read]` to `nums[write]` whenever `nums[read] != nums[write - 1]`.",
    approachSteps: [
      "Initialize `write = 1`.",
      "For `read` from `1` to `len(nums) - 1`: if `nums[read] != nums[write - 1]`, set `nums[write] = nums[read]` and `write += 1`.",
      "Return `write`.",
    ],
    relatedProblemIds: [18, 12],
    resources: [],
  },
  {
    id: 18,
    slug: "move-zeroes",
    title: "Move Zeroes",
    phaseOrder: 2,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/move-zeroes/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Same-Direction Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Swap non-zero elements forward to `write`.",
      "Relative order of non-zero elements stays preserved.",
    ],
    keyInsight:
      "Swap `nums[read]` with `nums[write]` whenever `nums[read] != 0`, advancing `write`.",
    approachSteps: [
      "Initialize `write = 0`.",
      "For `read` in `range(len(nums))`: if `nums[read] != 0`, swap `nums[write], nums[read]` and increment `write`.",
    ],
    relatedProblemIds: [17, 59],
    resources: [],
  },
  {
    id: 19,
    slug: "trapping-rain-water",
    title: "Trapping Rain Water",
    phaseOrder: 2,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/trapping-rain-water/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Opposite Two Pointers",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Water at `i` is `min(left_max[i], right_max[i]) - height[i]`.",
      "If `left_max <= right_max`, the left side is guaranteed to be the limiting wall.",
    ],
    keyInsight:
      "Advance the side with the smaller running max (`left_max <= right_max`), accumulating `side_max - height[ptr]` in O(1) space.",
    approachSteps: [
      "Initialize `l = 0, r = len(height) - 1, l_max = 0, r_max = 0, water = 0`.",
      "While `l < r`: if `height[l] <= height[r]`, update `l_max = max(l_max, height[l])`, add `l_max - height[l]`, `l += 1`.",
      "Else update `r_max = max(r_max, height[r])`, add `r_max - height[r]`, `r -= 1`.",
    ],
    relatedProblemIds: [15, 67],
    resources: [],
  },
  {
    id: 20,
    slug: "4sum",
    title: "4Sum",
    phaseOrder: 2,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/4sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Nested Two Pointers",
    optimalTime: "O(n^3)",
    optimalSpace: "O(n) (Timsort; excl. output)",
    hints: [
      "Fix two outer indices `i` and `j`, then run Two Pointers for `l` and `r`.",
      "Skip duplicates at all four levels.",
    ],
    keyInsight:
      "Sort `nums`, iterate `i` and `j` with duplicate skipping, and reduce the remaining pair to O(n) Two Pointers.",
    approachSteps: [
      "Sort `nums`.",
      "Loop `i` in `0..n-4` and `j` in `i+1..n-3`, skipping duplicate `nums[i]` and `nums[j]`.",
      "Run `l = j + 1, r = n - 1` for `target - nums[i] - nums[j]`, skipping duplicate `l`/`r` on match.",
    ],
    relatedProblemIds: [14, 16],
    resources: [],
  },

  // Phase 3 (21-30): Sliding Window
  {
    id: 21,
    slug: "best-time-to-buy-and-sell-stock",
    title: "Best Time to Buy and Sell Stock",
    phaseOrder: 3,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Sliding Min / Single Pass",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "You must buy before you sell.",
      "Track the minimum price seen so far as you scan.",
    ],
    keyInsight:
      "Maintain `min_price` so far and update `max_profit = max(max_profit, price - min_price)` at each day.",
    approachSteps: [
      "Initialize `min_price = float('inf')`, `best = 0`.",
      "For each `p` in `prices`: `min_price = min(min_price, p)` and `best = max(best, p - min_price)`.",
      "Return `best`.",
    ],
    relatedProblemIds: [36, 169],
    resources: [],
  },
  {
    id: 22,
    slug: "maximum-average-subarray-i",
    title: "Maximum Average Subarray I",
    phaseOrder: 3,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/maximum-average-subarray-i/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Fixed Sliding Window",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Maximizing the average of k elements is equivalent to maximizing their sum.",
      "Add `nums[i]` and subtract `nums[i - k]`.",
    ],
    keyInsight:
      "Compute the initial sum of `nums[:k]`, then slide by adding `nums[i]` and subtracting `nums[i - k]`.",
    approachSteps: [
      "Compute `curr = best = sum(nums[:k])`.",
      "For `i` from `k` to `len(nums) - 1`: `curr += nums[i] - nums[i - k]`, `best = max(best, curr)`.",
      "Return `best / k`.",
    ],
    relatedProblemIds: [25, 27],
    resources: [],
  },
  {
    id: 23,
    slug: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    phaseOrder: 3,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Variable Sliding Window",
    optimalTime: "O(n)",
    optimalSpace: "O(min(n, k))",
    hints: [
      "Store the last seen index of each character.",
      "Jump `left` to `max(left, last_seen[ch] + 1)` on repeat.",
    ],
    keyInsight:
      "Track `last_seen[ch]` and advance `left = max(left, last_seen[ch] + 1)` so `left` never moves backward.",
    approachSteps: [
      "Initialize `last_seen = {}`, `l = 0`, `best = 0`.",
      "For `r, ch` in `enumerate(s)`: if `ch in last_seen`, set `l = max(l, last_seen[ch] + 1)`.",
      "Update `last_seen[ch] = r` and `best = max(best, r - l + 1)`.",
    ],
    relatedProblemIds: [24, 28],
    resources: [],
  },
  {
    id: 24,
    slug: "longest-repeating-character-replacement",
    title: "Longest Repeating Character Replacement",
    phaseOrder: 3,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/longest-repeating-character-replacement/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Variable Sliding Window",
    optimalTime: "O(n)",
    optimalSpace: "O(1) (26 uppercase)",
    hints: [
      "Replacements needed = `window_len - max_freq`.",
      "You never need to shrink `max_freq` downward when looking for a longer window.",
    ],
    keyInsight:
      "A window is valid while `(r - l + 1) - max_freq <= k`; if exceeded, advance `l` by 1.",
    approachSteps: [
      "Track `counts = [0] * 26`, `max_freq = 0`, `l = 0`, `best = 0`.",
      "Increment `counts[s[r]]`, update `max_freq = max(max_freq, counts[s[r]])`.",
      "While `(r - l + 1) - max_freq > k`: decrement `counts[s[l]]` and `l += 1`; update `best`.",
    ],
    relatedProblemIds: [23, 30],
    resources: [],
  },
  {
    id: 25,
    slug: "permutation-in-string",
    title: "Permutation in String",
    phaseOrder: 3,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/permutation-in-string/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Fixed Sliding Window + Freq",
    optimalTime: "O(n)",
    optimalSpace: "O(1) (26 letters)",
    hints: [
      "A permutation of `s1` is a window of length `len(s1)` with identical 26-letter counts.",
      "Maintain a `matches` counter out of 26.",
    ],
    keyInsight:
      "Slide a fixed window of size `len(s1)` over `s2` and check if the 26-letter frequency arrays match.",
    approachSteps: [
      "If `len(s1) > len(s2)`, return `False`.",
      "Initialize 26-int frequency arrays for `s1` and `s2[:len(s1)]`.",
      "Slide `r` from `len(s1)` to `len(s2) - 1`, adding `s2[r]` and removing `s2[r - len(s1)]`; return `True` if counts match.",
    ],
    relatedProblemIds: [2, 27],
    resources: [],
  },
  {
    id: 26,
    slug: "minimum-size-subarray-sum",
    title: "Minimum Size Subarray Sum",
    phaseOrder: 3,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/minimum-size-subarray-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Variable Sliding Window",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "All numbers are positive, so adding elements increases sum and removing decreases sum.",
      "Shrink `l` inside `while curr_sum >= target`.",
    ],
    keyInsight:
      "Expand `r` to reach `curr_sum >= target`, then greedily shrink `l` while `curr_sum >= target` to minimize length.",
    approachSteps: [
      "Initialize `l = 0, curr = 0, best = float('inf')`.",
      "For `r, x` in `enumerate(nums)`: `curr += x`.",
      "While `curr >= target`: `best = min(best, r - l + 1)`, `curr -= nums[l]`, `l += 1`.",
    ],
    relatedProblemIds: [28, 34],
    resources: [],
  },
  {
    id: 27,
    slug: "find-all-anagrams-in-a-string",
    title: "Find All Anagrams in a String",
    phaseOrder: 3,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/find-all-anagrams-in-a-string/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Fixed Sliding Window + Freq",
    optimalTime: "O(n)",
    optimalSpace: "O(1) aux (excl. output)",
    hints: [
      "Same fixed-window frequency check as Permutation in String, but collect all start indices.",
      "Use a 26-letter array.",
    ],
    keyInsight:
      "Slide a fixed window of length `len(p)` across `s` and record `l` whenever the 26-letter counts match.",
    approachSteps: [
      "If `len(p) > len(s)`, return `[]`.",
      "Build 26-letter counts for `p` and the first `len(p)` chars of `s`.",
      "Slide across `s`, updating counts in O(1) and appending `r - len(p) + 1` on match.",
    ],
    relatedProblemIds: [25, 7],
    resources: [],
  },
  {
    id: 28,
    slug: "minimum-window-substring",
    title: "Minimum Window Substring",
    phaseOrder: 3,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/minimum-window-substring/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Variable Sliding Window",
    optimalTime: "O(m + n)",
    optimalSpace: "O(k) (charset)",
    hints: [
      "Track `have` vs `required` distinct characters.",
      "Shrink from `l` only while `have == required`.",
    ],
    keyInsight:
      "Use `have == len(need)` to validate the window in O(1), then shrink `l` while valid to capture the shortest slice.",
    approachSteps: [
      "Build `need = Counter(t)` and set `have = 0, required = len(need)`.",
      "Expand `r`, incrementing `window[ch]` and `have` when `window[ch] == need[ch]`.",
      "While `have == required`: update shortest slice, decrement `window[s[l]]`, decrement `have` if below `need[s[l]]`, and `l += 1`.",
    ],
    relatedProblemIds: [26, 23],
    resources: [],
  },
  {
    id: 29,
    slug: "sliding-window-maximum",
    title: "Sliding Window Maximum",
    phaseOrder: 3,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/sliding-window-maximum/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Monotonic Decreasing Deque",
    optimalTime: "O(n)",
    optimalSpace: "O(k)",
    hints: [
      "A smaller element before a larger element can never be the window maximum.",
      "Store indices in a `deque` in decreasing value order.",
    ],
    keyInsight:
      "Maintain a monotonic decreasing deque of indices: pop smaller values from the right, evict out-of-window indices from the left.",
    approachSteps: [
      "Initialize `dq = deque()` and `res = []`.",
      "For `i, x` in `enumerate(nums)`: pop from right while `dq and nums[dq[-1]] <= x`, then `dq.append(i)`.",
      "If `dq[0] <= i - k`, `dq.popleft()`; if `i >= k - 1`, append `nums[dq[0]]`.",
    ],
    relatedProblemIds: [22, 64],
    resources: [],
  },
  {
    id: 30,
    slug: "max-consecutive-ones-iii",
    title: "Max Consecutive Ones III",
    phaseOrder: 3,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/max-consecutive-ones-iii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Variable Sliding Window",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Rephrase as: longest subarray containing at most `k` zeros.",
      "Increment `zeros` on `0` and shrink `l` while `zeros > k`.",
    ],
    keyInsight:
      "Track the count of zeros in `[l, r]`; shrink `l` whenever `zeros > k` and maximize `r - l + 1`.",
    approachSteps: [
      "Initialize `l = 0, zeros = 0, best = 0`.",
      "For `r, bit` in `enumerate(nums)`: if `bit == 0`, `zeros += 1`.",
      "While `zeros > k`: if `nums[l] == 0`, `zeros -= 1`; `l += 1`. Update `best = max(best, r - l + 1)`.",
    ],
    relatedProblemIds: [24, 23],
    resources: [],
  },

  // Phase 4 (31-40): Prefix Sum & Kadane's Patterns
  {
    id: 31,
    slug: "running-sum-of-1d-array",
    title: "Running Sum of 1D Array",
    phaseOrder: 4,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/running-sum-of-1d-array/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "1D Prefix Sum",
    optimalTime: "O(n)",
    optimalSpace: "O(1) in-place (O(n) new list)",
    hints: ["Each element becomes the sum of itself and the previous running sum."],
    keyInsight: "Accumulate `nums[i] += nums[i - 1]` from `i = 1` to `n - 1`.",
    approachSteps: [
      "Loop `i` from `1` to `len(nums) - 1`.",
      "Set `nums[i] += nums[i - 1]`.",
      "Return `nums`.",
    ],
    relatedProblemIds: [32, 33],
    resources: [],
  },
  {
    id: 32,
    slug: "range-sum-query-immutable",
    title: "Range Sum Query - Immutable",
    phaseOrder: 4,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/range-sum-query-immutable/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "1D Prefix Sum",
    optimalTime: "O(n) init / O(1) query",
    optimalSpace: "O(n)",
    hints: ["Pad `prefix` with a leading `0` so `left == 0` needs no special case."],
    keyInsight:
      "Store `prefix[i + 1] = prefix[i] + nums[i]` so `sumRange(l, r)` is `prefix[r + 1] - prefix[l]`.",
    approachSteps: [
      "In `__init__`, build `self.prefix = [0]` and append `self.prefix[-1] + x` for each `x`.",
      "In `sumRange(left, right)`, return `self.prefix[right + 1] - self.prefix[left]`.",
    ],
    relatedProblemIds: [31, 39],
    resources: [],
  },
  {
    id: 33,
    slug: "find-pivot-index",
    title: "Find Pivot Index",
    phaseOrder: 4,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/find-pivot-index/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Running Prefix Sum",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: ["`right_sum = total - left_sum - nums[i]`."],
    keyInsight:
      "Compute `total = sum(nums)` once, then check `left_sum == total - left_sum - x` in a single O(1)-space pass.",
    approachSteps: [
      "Compute `total = sum(nums)` and `left = 0`.",
      "For `i, x` in `enumerate(nums)`: if `left == total - left - x`, return `i`; else `left += x`.",
      "Return `-1` if no pivot exists.",
    ],
    relatedProblemIds: [31, 9],
    resources: [],
  },
  {
    id: 34,
    slug: "subarray-sum-equals-k",
    title: "Subarray Sum Equals K",
    phaseOrder: 4,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/subarray-sum-equals-k/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Prefix Sum + Hash Map",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Negatives prevent Sliding Window.",
      "Count how many earlier prefixes equal `running_sum - k`.",
    ],
    keyInsight:
      "Seed `counts = {0: 1}` and add `counts[running - k]` at each step before incrementing `counts[running]`.",
    approachSteps: [
      "Initialize `counts = defaultdict(int); counts[0] = 1`, `running = 0, ans = 0`.",
      "For `x` in `nums`: `running += x`, `ans += counts[running - k]`, `counts[running] += 1`.",
      "Return `ans`.",
    ],
    relatedProblemIds: [35, 40],
    resources: [],
  },
  {
    id: 35,
    slug: "contiguous-array",
    title: "Contiguous Array",
    phaseOrder: 4,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/contiguous-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Prefix Sum + Hash Map",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Replace `0` with `-1` so equal `0`s and `1`s means subarray sum `0`.",
      "Store the earliest index of each prefix sum.",
    ],
    keyInsight:
      "Treat `0` as `-1` and store `first_idx[balance]` (seeded with `{0: -1}`); when `balance` repeats, `i - first_idx[balance]` is balanced.",
    approachSteps: [
      "Initialize `first_idx = {0: -1}`, `balance = 0`, `best = 0`.",
      "For `i, bit` in `enumerate(nums)`: add `+1` for `1` or `-1` for `0`.",
      "If `balance in first_idx`, update `best = max(best, i - first_idx[balance])`; else set `first_idx[balance] = i`.",
    ],
    relatedProblemIds: [34, 40],
    resources: [],
  },
  {
    id: 36,
    slug: "maximum-subarray",
    title: "Maximum Subarray",
    phaseOrder: 4,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/maximum-subarray/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Kadane's Algorithm",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Should you extend the previous subarray or start fresh at `nums[i]`?",
      "Initialize `curr` and `best` with `nums[0]` for all-negative arrays.",
    ],
    keyInsight:
      "Kadane's recurrence `curr = max(x, curr + x)` resets whenever the running prefix turns negative, then updates `best = max(best, curr)`.",
    approachSteps: [
      "Initialize `curr = best = nums[0]`.",
      "For `x` in `nums[1:]`: `curr = max(x, curr + x)` and `best = max(best, curr)`.",
      "Return `best`.",
    ],
    relatedProblemIds: [37, 159],
    resources: [],
  },
  {
    id: 37,
    slug: "maximum-product-subarray",
    title: "Maximum Product Subarray",
    phaseOrder: 4,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/maximum-product-subarray/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Kadane Max/Min Product",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "A negative number flips the most negative product into the largest positive product.",
      "Track both `curr_max` and `curr_min`.",
    ],
    keyInsight:
      "Maintain both `curr_max` and `curr_min` at every index; when `x < 0`, swap them before multiplying.",
    approachSteps: [
      "Initialize `curr_max = curr_min = best = nums[0]`.",
      "For `x` in `nums[1:]`: if `x < 0`, swap `curr_max, curr_min`.",
      "Update `curr_max = max(x, curr_max * x)`, `curr_min = min(x, curr_min * x)`, `best = max(best, curr_max)`.",
    ],
    relatedProblemIds: [36, 38],
    resources: [],
  },
  {
    id: 38,
    slug: "subarray-product-less-than-k",
    title: "Subarray Product Less Than K",
    phaseOrder: 4,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/subarray-product-less-than-k/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sliding Window Product",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "All elements are positive integers >= 1.",
      "Each valid window `[l, r]` contributes `r - l + 1` subarrays ending at `r`.",
    ],
    keyInsight:
      "Maintain `prod < k` with a sliding window; once valid, add `r - l + 1` subarrays ending at `r`.",
    approachSteps: [
      "If `k <= 1`, return `0`.",
      "Initialize `l = 0, prod = 1, ans = 0`.",
      "Multiply `prod *= nums[r]`, divide by `nums[l]` while `prod >= k`, then add `r - l + 1`.",
    ],
    relatedProblemIds: [26, 37],
    resources: [],
  },
  {
    id: 39,
    slug: "range-sum-query-2d-immutable",
    title: "Range Sum Query 2D - Immutable",
    phaseOrder: 4,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/range-sum-query-2d-immutable/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "2D Prefix Sum",
    optimalTime: "O(m * n) init / O(1) query",
    optimalSpace: "O(m * n)",
    hints: [
      "Pad a `(m + 1) x (n + 1)` matrix with zeros.",
      "Use inclusion-exclusion: add top-left overlap back once.",
    ],
    keyInsight:
      "Precompute `P[r+1][c+1] = matrix[r][c] + P[r][c+1] + P[r+1][c] - P[r][c]` for O(1) submatrix sums.",
    approachSteps: [
      "Allocate `(m + 1) x (n + 1)` zero-padded `P`.",
      "Fill `P` row by row using inclusion-exclusion.",
      "Answer `sumRegion(r1, c1, r2, c2)` as `P[r2+1][c2+1] - P[r1][c2+1] - P[r2+1][c1] + P[r1][c1]`.",
    ],
    relatedProblemIds: [32, 34],
    resources: [],
  },
  {
    id: 40,
    slug: "subarray-sums-divisible-by-k",
    title: "Subarray Sums Divisible by K",
    phaseOrder: 4,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/subarray-sums-divisible-by-k/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Prefix Sum Modulo + Map",
    optimalTime: "O(n)",
    optimalSpace: "O(min(n, k))",
    hints: [
      "Two prefixes with the same remainder modulo `k` have a difference divisible by `k`.",
      "Python's `% k` is always in `0..k-1`.",
    ],
    keyInsight:
      "Count prefix remainders `running % k` seeded with `{0: 1}` and add `rem_counts[rem]` before incrementing.",
    approachSteps: [
      "Initialize `rem_counts = {0: 1}`, `running = 0, ans = 0`.",
      "For `x` in `nums`: `running = (running + x) % k`, `ans += rem_counts.get(running, 0)`.",
      "Increment `rem_counts[running]` and return `ans`.",
    ],
    relatedProblemIds: [34, 35],
    resources: [],
  },

  // Phase 5 (41-50): Binary Search
  {
    id: 41,
    slug: "binary-search",
    title: "Binary Search",
    phaseOrder: 5,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/binary-search/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Classic Binary Search",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: ["Compare `nums[mid]` with `target` and discard half the range."],
    keyInsight:
      "Maintain closed bounds `[l, r]` with `while l <= r` and shrink by `mid ± 1`.",
    approachSteps: [
      "Set `l = 0, r = len(nums) - 1`.",
      "While `l <= r`: compute `mid = l + (r - l) // 2`.",
      "Return `mid` on match, else update `l = mid + 1` or `r = mid - 1`; return `-1` if exhausted.",
    ],
    relatedProblemIds: [42, 43],
    resources: [],
  },
  {
    id: 42,
    slug: "search-insert-position",
    title: "Search Insert Position",
    phaseOrder: 5,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/search-insert-position/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Lower-Bound Binary Search",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: ["When the loop ends with `l > r`, `l` is the first index >= `target`."],
    keyInsight:
      "Standard `l <= r` binary search naturally leaves `l` at the lower-bound insertion index.",
    approachSteps: [
      "Run `l = 0, r = len(nums) - 1` binary search.",
      "If `nums[mid] == target`, return `mid`; if `< target`, `l = mid + 1`; else `r = mid - 1`.",
      "Return `l`.",
    ],
    relatedProblemIds: [41, 44],
    resources: [],
  },
  {
    id: 43,
    slug: "guess-number-higher-or-lower",
    title: "Guess Number Higher or Lower",
    phaseOrder: 5,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/guess-number-higher-or-lower/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Binary Search on Range",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: ["Treat `1..n` as a sorted implicit range and query `guess(mid)`."],
    keyInsight:
      "Binary search `[1, n]` using `guess(mid)` feedback (`0` found, `-1` lower, `1` higher).",
    approachSteps: [
      "Set `l = 1, r = n`.",
      "Check `g = guess(mid)`: return `mid` if `0`, `r = mid - 1` if `-1`, `l = mid + 1` if `1`.",
    ],
    relatedProblemIds: [41, 48],
    resources: [],
  },
  {
    id: 44,
    slug: "find-first-and-last-position-of-element-in-sorted-array",
    title: "Find First and Last Position of Element in Sorted Array",
    phaseOrder: 5,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/find-first-and-last-position-of-element-in-sorted-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Lower & Upper Bound Search",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: ["Run two biased binary searches: one biased left, one biased right."],
    keyInsight:
      "Do not stop on the first match; record `ans = mid` and keep searching left for first, right for last.",
    approachSteps: [
      "Write `find_bound(is_first)` helper using `l <= r`.",
      "When `nums[mid] == target`, save `idx = mid` and set `r = mid - 1` (if `is_first`) or `l = mid + 1`.",
      "Return `[find_bound(True), find_bound(False)]`.",
    ],
    relatedProblemIds: [42, 45],
    resources: [],
  },
  {
    id: 45,
    slug: "search-in-rotated-sorted-array",
    title: "Search in Rotated Sorted Array",
    phaseOrder: 5,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/search-in-rotated-sorted-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Rotated Binary Search",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: [
      "At least one of `[l..mid]` or `[mid..r]` is always sorted.",
      "Check if `target` lies inside the sorted half.",
    ],
    keyInsight:
      "Identify which half is sorted (`nums[l] <= nums[mid]`), then test whether `target` falls within that sorted range.",
    approachSteps: [
      "Set `l = 0, r = len(nums) - 1`.",
      "If `nums[l] <= nums[mid]`, left half is sorted: keep left if `nums[l] <= target < nums[mid]`, else go right.",
      "Else right half is sorted: keep right if `nums[mid] < target <= nums[r]`, else go left.",
    ],
    relatedProblemIds: [46, 41],
    resources: [],
  },
  {
    id: 46,
    slug: "find-minimum-in-rotated-sorted-array",
    title: "Find Minimum in Rotated Sorted Array",
    phaseOrder: 5,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Rotated Binary Search",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    hints: [
      "Compare `nums[mid]` with `nums[r]`.",
      "If `nums[mid] > nums[r]`, the pivot (minimum) is strictly to the right.",
    ],
    keyInsight:
      "Use `while l < r`: if `nums[mid] > nums[r]`, `l = mid + 1`; else `r = mid`.",
    approachSteps: [
      "Set `l = 0, r = len(nums) - 1`.",
      "While `l < r`: `mid = (l + r) // 2`; if `nums[mid] > nums[r]`, `l = mid + 1`, else `r = mid`.",
      "Return `nums[l]`.",
    ],
    relatedProblemIds: [45, 41],
    resources: [],
  },
  {
    id: 47,
    slug: "search-a-2d-matrix",
    title: "Search a 2D Matrix",
    phaseOrder: 5,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/search-a-2d-matrix/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Flattened 2D Binary Search",
    optimalTime: "O(log(m * n))",
    optimalSpace: "O(1)",
    hints: [
      "Treat the `m x n` matrix as a virtual sorted array of length `m * n`.",
      "Map `mid` via `divmod(mid, n)`.",
    ],
    keyInsight: "Binary search `[0, m * n - 1]` and index `matrix[mid // n][mid % n]`.",
    approachSteps: [
      "Set `m, n = len(matrix), len(matrix[0])` and `l, r = 0, m * n - 1`.",
      "Compute `r_idx, c_idx = divmod(mid, n)` and read `val = matrix[r_idx][c_idx]`.",
      "Compare `val` to `target` and adjust `l` or `r`.",
    ],
    relatedProblemIds: [41, 42],
    resources: [],
  },
  {
    id: 48,
    slug: "koko-eating-bananas",
    title: "Koko Eating Bananas",
    phaseOrder: 5,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/koko-eating-bananas/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Binary Search on Answer",
    optimalTime: "O(n log max(piles))",
    optimalSpace: "O(1)",
    hints: [
      "Can Koko finish in `h` hours at speed `k`? That predicate is monotonic.",
      "Search `[1, max(piles)]`.",
    ],
    keyInsight:
      "Binary search the eating speed `k` in `[1, max(piles)]` using integer ceiling `(p + k - 1) // k`.",
    approachSteps: [
      "Set `l = 1, r = max(piles), ans = r`.",
      "For `mid`, compute total hours `sum((p + mid - 1) // mid for p in piles)`.",
      "If `hours <= h`: `ans = mid`, `r = mid - 1`; else `l = mid + 1`.",
    ],
    relatedProblemIds: [50, 43],
    resources: [],
  },
  {
    id: 49,
    slug: "median-of-two-sorted-arrays",
    title: "Median of Two Sorted Arrays",
    phaseOrder: 5,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/median-of-two-sorted-arrays/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Binary Search Partition",
    optimalTime: "O(log(min(m, n)))",
    optimalSpace: "O(1)",
    hints: [
      "Binary search how many elements `i` to take from the shorter array.",
      "`j = (m + n + 1) // 2 - i` is then fixed.",
    ],
    keyInsight:
      "Partition both arrays so `left_A <= right_B` and `left_B <= right_A`, binary searching on the shorter array.",
    approachSteps: [
      "Ensure `len(A) <= len(B)`; set `half = (len(A) + len(B) + 1) // 2`.",
      "Binary search `i` in `[0, len(A)]` with `j = half - i`.",
      "Check `A_left <= B_right and B_left <= A_right`; compute median from boundary max/min.",
    ],
    relatedProblemIds: [45, 50],
    resources: [],
  },
  {
    id: 50,
    slug: "split-array-largest-sum",
    title: "Split Array Largest Sum",
    phaseOrder: 5,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/split-array-largest-sum/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Binary Search on Answer",
    optimalTime: "O(n log sum(nums))",
    optimalSpace: "O(1)",
    hints: [
      "What is the minimum and maximum possible largest-subarray sum?",
      "Greedily pack elements until exceeding `mid` to count subarrays needed.",
    ],
    keyInsight:
      "Binary search the max-subarray cap in `[max(nums), sum(nums)]` and greedily verify if `<= k` splits suffice.",
    approachSteps: [
      "Set `l = max(nums), r = sum(nums), ans = r`.",
      "In `can_split(cap)`: greedily accumulate `curr`; start a new subarray when `curr + x > cap`.",
      "If `splits <= k`: `ans = mid, r = mid - 1`; else `l = mid + 1`.",
    ],
    relatedProblemIds: [48, 49],
    resources: [],
  },

  // Phase 6 (51-60): Sorting & Intervals
  {
    id: 51,
    slug: "merge-sorted-array",
    title: "Merge Sorted Array",
    phaseOrder: 6,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/merge-sorted-array/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Backward Merge Pointers",
    optimalTime: "O(m + n)",
    optimalSpace: "O(1)",
    hints: [
      "Merging from the front overwrites `nums1`.",
      "Fill `nums1` from index `m + n - 1` backward.",
    ],
    keyInsight:
      "Compare `nums1[p1]` and `nums2[p2]` from the back and write the larger value at `write = m + n - 1`.",
    approachSteps: [
      "Set `p1 = m - 1, p2 = n - 1, write = m + n - 1`.",
      "While `p2 >= 0`: write `nums1[p1]` if `p1 >= 0 and nums1[p1] > nums2[p2]`, else `nums2[p2]`.",
      "Decrement `write` and the chosen pointer.",
    ],
    relatedProblemIds: [12, 52],
    resources: [],
  },
  {
    id: 52,
    slug: "merge-intervals",
    title: "Merge Intervals",
    phaseOrder: 6,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/merge-intervals/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort + Linear Interval Merge",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Sort intervals by start time.",
      "Overlap occurs when `start <= merged[-1][1]`.",
    ],
    keyInsight:
      "Sort by start time and extend `merged[-1][1] = max(merged[-1][1], end)` whenever `start <= merged[-1][1]`.",
    approachSteps: [
      "Sort `intervals` by `x[0]`.",
      "Initialize `merged = [intervals[0]]`.",
      "For `[s, e]` in `intervals[1:]`: merge if `s <= merged[-1][1]`, else append `[s, e]`.",
    ],
    relatedProblemIds: [53, 55],
    resources: [],
  },
  {
    id: 53,
    slug: "insert-interval",
    title: "Insert Interval",
    phaseOrder: 6,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/insert-interval/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Linear Interval Merge",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "Input is already sorted and non-overlapping.",
      "Split into 3 phases: strictly before, overlapping, strictly after.",
    ],
    keyInsight:
      "Append intervals ending before `newInterval[0]`, merge all overlapping ones into `newInterval`, then append the rest.",
    approachSteps: [
      "While `i < n and intervals[i][1] < newInterval[0]`: append `intervals[i]`.",
      "While `i < n and intervals[i][0] <= newInterval[1]`: expand `newInterval` min-start / max-end.",
      "Append `newInterval` and all remaining intervals.",
    ],
    relatedProblemIds: [52, 54],
    resources: [],
  },
  {
    id: 54,
    slug: "non-overlapping-intervals",
    title: "Non-overlapping Intervals",
    phaseOrder: 6,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/non-overlapping-intervals/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Sort by End",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n) (Timsort)",
    hints: [
      "Always keep the interval that finishes earliest.",
      "Touching endpoints `[1, 2]` and `[2, 3]` do not overlap.",
    ],
    keyInsight:
      "Sort by end time; increment `removals` if `start < prev_end`, otherwise update `prev_end = end`.",
    approachSteps: [
      "Sort `intervals` by `x[1]`.",
      "Set `prev_end = intervals[0][1]`, `removals = 0`.",
      "For `s, e` in `intervals[1:]`: if `s < prev_end`, `removals += 1`; else `prev_end = e`.",
    ],
    relatedProblemIds: [57, 52],
    resources: [],
  },
  {
    id: 55,
    slug: "meeting-rooms",
    title: "Meeting Rooms",
    phaseOrder: 6,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/meeting-rooms/",
    difficulty: "Easy",
    isPremium: true,
    pattern: "Sort + Overlap Check",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n) (Timsort)",
    hints: ["Sort by start time and check adjacent meetings."],
    keyInsight:
      "After sorting by start time, a conflict exists iff any `intervals[i][0] < intervals[i - 1][1]`.",
    approachSteps: [
      "Sort `intervals` by start time.",
      "For `i` from `1` to `len(intervals) - 1`: if `intervals[i][0] < intervals[i - 1][1]`, return `False`.",
      "Return `True`.",
    ],
    relatedProblemIds: [56, 52],
    resources: [],
  },
  {
    id: 56,
    slug: "meeting-rooms-ii",
    title: "Meeting Rooms II",
    phaseOrder: 6,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/meeting-rooms-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sweep Line / Min-Heap",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Track the earliest-ending active meeting in a min-heap.",
      "If `start >= heap[0]`, reuse that room (`heappop`).",
    ],
    keyInsight:
      "Sort meetings by start time and maintain active end times in a min-heap; `len(heap)` is the peak room count.",
    approachSteps: [
      "Sort `intervals` by `x[0]` and initialize `heap = []`.",
      "For `start, end` in `intervals`: if `heap and heap[0] <= start`, `heapq.heappop(heap)`.",
      "Push `end` to `heap`; return `len(heap)`.",
    ],
    relatedProblemIds: [55, 58],
    resources: [],
  },
  {
    id: 57,
    slug: "minimum-number-of-arrows-to-burst-balloons",
    title: "Minimum Number of Arrows to Burst Balloons",
    phaseOrder: 6,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/minimum-number-of-arrows-to-burst-balloons/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Sort by End",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n) (Timsort)",
    hints: [
      "Shoot an arrow at the earliest right boundary `prev_end`.",
      "Here touching endpoints DO share an arrow (`start <= prev_end`).",
    ],
    keyInsight:
      "Sort balloons by `x_end`; shoot at `prev_end` and only add a new arrow when `start > prev_end`.",
    approachSteps: [
      "Sort `points` by `x[1]`.",
      "Initialize `arrows = 1`, `arrow_pos = points[0][1]`.",
      "For `s, e` in `points[1:]`: if `s > arrow_pos`, increment `arrows` and set `arrow_pos = e`.",
    ],
    relatedProblemIds: [54, 52],
    resources: [],
  },
  {
    id: 58,
    slug: "minimum-interval-to-include-each-query",
    title: "Minimum Interval to Include Each Query",
    phaseOrder: 6,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/minimum-interval-to-include-each-query/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Offline Sort + Min-Heap",
    optimalTime: "O(n log n + q log q)",
    optimalSpace: "O(n + q)",
    hints: [
      "Sort both intervals and queries (preserving original query indices).",
      "Push `(length, right)` into a min-heap while `left <= q`, then pop expired `right < q`.",
    ],
    keyInsight:
      "Process sorted queries offline with a min-heap keyed by `(interval_length, right_end)` to lazily evict expired intervals.",
    approachSteps: [
      "Sort `intervals` by start; sort `(q, idx)` pairs.",
      "For each `q`: push `(r - l + 1, r)` for all intervals with `l <= q`.",
      "Pop while `heap and heap[0][1] < q`; record `heap[0][0]` if non-empty else `-1`.",
    ],
    relatedProblemIds: [56, 52],
    resources: [],
  },
  {
    id: 59,
    slug: "sort-colors",
    title: "Sort Colors",
    phaseOrder: 6,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/sort-colors/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Dutch National Flag",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Maintain 3 regions: `[0..low-1]` are 0s, `[low..mid-1]` are 1s, `[high+1..n-1]` are 2s.",
    ],
    keyInsight:
      "On `nums[mid] == 0` swap with `low` and advance both; on `2` swap with `high` and decrement `high` only (re-inspect swapped element).",
    approachSteps: [
      "Set `low = 0, mid = 0, high = len(nums) - 1`.",
      "While `mid <= high`: handle `0` (swap `low`, `low += 1, mid += 1`), `1` (`mid += 1`), `2` (swap `high`, `high -= 1`).",
    ],
    relatedProblemIds: [18, 51],
    resources: [],
  },
  {
    id: 60,
    slug: "largest-number",
    title: "Largest Number",
    phaseOrder: 6,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/largest-number/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Custom Comparator Sort",
    optimalTime: "O(k * n log n)",
    optimalSpace: "O(n * k)",
    hints: [
      "Compare `a + b` vs `b + a` as strings.",
      "Guard against `['0', '0']` returning `'00'`.",
    ],
    keyInsight:
      "Sort stringified numbers using `cmp_to_key(lambda a, b: -1 if a + b > b + a else 1)` and collapse leading `'0'`.",
    approachSteps: [
      "Convert `nums` to `strs = [str(x) for x in nums]`.",
      "Sort with `functools.cmp_to_key` comparing `a + b` vs `b + a`.",
      "Return `'0'` if `strs[0] == '0'` else `''.join(strs)`.",
    ],
    relatedProblemIds: [52, 59],
    resources: [],
  },
];
