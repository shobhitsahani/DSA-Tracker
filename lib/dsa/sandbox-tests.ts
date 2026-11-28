import { getDSAProblemById } from "@/content/dsa";
import type { DSAProblem } from "@/content/dsa/schema";

export type ProblemSandboxConfig = {
  problemId: number;
  functionName: string;
  isClassBased: boolean;
  hasFullSuite: boolean;
  publicTestsCount: number;
  hiddenTestsCount: number;
  starterCodePython: string;
};

type InputKind =
  | "json"
  | "tree_arg0"
  | "lca_tree"
  | "linked_list_array"
  | "graph"
  | "in_place_arg0";

type CompareKind = "exact" | "float" | "unordered_list" | "unordered_nested";

type FunctionTestCase = {
  name: string;
  args: unknown[];
  expected: unknown;
};

type ClassTestCase = {
  name: string;
  ops: string[];
  args: unknown[][];
  expected: unknown[];
};

type CuratedFunctionSpec = {
  isClassBased: false;
  functionName: string;
  starterCodePython: string;
  inputKind?: InputKind;
  compare?: CompareKind;
  publicTests: FunctionTestCase[];
  hiddenTests: FunctionTestCase[];
};

type CuratedClassSpec = {
  isClassBased: true;
  functionName: string;
  starterCodePython: string;
  initTreeArg0?: boolean;
  floatCompare?: boolean;
  publicTests: ClassTestCase[];
  hiddenTests: ClassTestCase[];
};

type CuratedProblemSpec = CuratedFunctionSpec | CuratedClassSpec;

type ProblemWithOptionalExamples = DSAProblem & {
  examples?: Array<{
    name?: string;
    args?: unknown[];
    input?: unknown;
    expected?: unknown;
  }>;
};

function fnStarter(signature: string, doc?: string): string {
  const comment = doc ? `    # ${doc}\n` : "";
  return `def ${signature}:\n${comment}    pass\n`;
}

const CURATED_SPECS: Record<number, CuratedProblemSpec> = {
  // Phase 2: Two Pointers
  13: {
    isClassBased: false,
    functionName: "twoSum",
    starterCodePython: fnStarter("twoSum(numbers: List[int], target: int) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[2, 7, 11, 15], 9], expected: [1, 2] },
      { name: "Example 2", args: [[2, 3, 4], 6], expected: [1, 3] },
    ],
    hiddenTests: [
      { name: "Negatives", args: [[-1, 0], -1], expected: [1, 2] },
      { name: "Duplicates", args: [[1, 2, 3, 4, 4, 9, 56, 90], 8], expected: [4, 5] },
      { name: "Two negatives", args: [[-10, -5, -2, 0, 4], -7], expected: [2, 3] },
    ],
  },
  14: {
    isClassBased: false,
    functionName: "threeSum",
    starterCodePython: fnStarter("threeSum(nums: List[int]) -> List[List[int]]"),
    compare: "unordered_nested",
    publicTests: [
      { name: "Example 1", args: [[-1, 0, 1, 2, -1, -4]], expected: [[-1, -1, 2], [-1, 0, 1]] },
      { name: "No triplets", args: [[0, 1, 1]], expected: [] },
    ],
    hiddenTests: [
      { name: "All zeros", args: [[0, 0, 0, 0]], expected: [[0, 0, 0]] },
      { name: "Empty", args: [[]], expected: [] },
      { name: "Multiple pairs", args: [[-2, 0, 1, 1, 2]], expected: [[-2, 0, 2], [-2, 1, 1]] },
    ],
  },
  15: {
    isClassBased: false,
    functionName: "maxArea",
    starterCodePython: fnStarter("maxArea(height: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49 },
      { name: "Example 2", args: [[1, 1]], expected: 1 },
    ],
    hiddenTests: [
      { name: "Zero heights", args: [[0, 2, 0]], expected: 0 },
      { name: "Increasing", args: [[1, 2, 3, 4, 5]], expected: 6 },
      { name: "Wide tall ends", args: [[10, 1, 1, 1, 10]], expected: 40 },
    ],
  },
  16: {
    isClassBased: false,
    functionName: "threeSumClosest",
    starterCodePython: fnStarter("threeSumClosest(nums: List[int], target: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[-1, 2, 1, -4], 1], expected: 2 },
      { name: "Example 2", args: [[0, 0, 0], 1], expected: 0 },
    ],
    hiddenTests: [
      { name: "Exact match", args: [[1, 1, 1, 0], -100], expected: 2 },
      { name: "Negative target", args: [[-5, -2, 1, 4], -4], expected: -3 },
      { name: "Large values", args: [[4, 0, 5, -5, 3, 3, 0, -4, -5], -2], expected: -2 },
    ],
  },
  19: {
    isClassBased: false,
    functionName: "trap",
    starterCodePython: fnStarter("trap(height: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expected: 6 },
      { name: "Example 2", args: [[4, 2, 0, 3, 2, 5]], expected: 9 },
    ],
    hiddenTests: [
      { name: "Empty", args: [[]], expected: 0 },
      { name: "Monotonic", args: [[1, 2, 3, 4]], expected: 0 },
      { name: "Bowl", args: [[5, 0, 0, 0, 5]], expected: 15 },
    ],
  },
  20: {
    isClassBased: false,
    functionName: "fourSum",
    starterCodePython: fnStarter("fourSum(nums: List[int], target: int) -> List[List[int]]"),
    compare: "unordered_nested",
    publicTests: [
      {
        name: "Example 1",
        args: [[1, 0, -1, 0, -2, 2], 0],
        expected: [
          [-2, -1, 1, 2],
          [-2, 0, 0, 2],
          [-1, 0, 0, 1],
        ],
      },
      { name: "Example 2", args: [[2, 2, 2, 2, 2], 8], expected: [[2, 2, 2, 2]] },
    ],
    hiddenTests: [
      { name: "Too short", args: [[1, 2, 3], 6], expected: [] },
      { name: "No match", args: [[1, 2, 3, 4], 100], expected: [] },
      { name: "Negatives", args: [[-3, -1, 0, 2, 4, 5], 0], expected: [[-3, -1, 0, 4]] },
    ],
  },

  // Phase 3: Sliding Window
  23: {
    isClassBased: false,
    functionName: "lengthOfLongestSubstring",
    starterCodePython: fnStarter("lengthOfLongestSubstring(s: str) -> int"),
    publicTests: [
      { name: "Example 1", args: ["abcabcbb"], expected: 3 },
      { name: "Example 2", args: ["bbbbb"], expected: 1 },
      { name: "Example 3", args: ["pwwkew"], expected: 3 },
    ],
    hiddenTests: [
      { name: "Empty", args: [""], expected: 0 },
      { name: "Single space", args: [" "], expected: 1 },
      { name: "All unique", args: ["abcdef"], expected: 6 },
    ],
  },
  24: {
    isClassBased: false,
    functionName: "characterReplacement",
    starterCodePython: fnStarter("characterReplacement(s: str, k: int) -> int"),
    publicTests: [
      { name: "Example 1", args: ["ABAB", 2], expected: 4 },
      { name: "Example 2", args: ["AABABBA", 1], expected: 4 },
    ],
    hiddenTests: [
      { name: "Zero k", args: ["AAABBC", 0], expected: 3 },
      { name: "Single char", args: ["A", 0], expected: 1 },
      { name: "All different", args: ["ABCD", 2], expected: 3 },
    ],
  },
  25: {
    isClassBased: false,
    functionName: "checkInclusion",
    starterCodePython: fnStarter("checkInclusion(s1: str, s2: str) -> bool"),
    publicTests: [
      { name: "Example 1", args: ["ab", "eidbaooo"], expected: true },
      { name: "Example 2", args: ["ab", "eidboaoo"], expected: false },
    ],
    hiddenTests: [
      { name: "s1 longer", args: ["abcd", "ab"], expected: false },
      { name: "Exact match", args: ["adc", "dcda"], expected: true },
      { name: "Single char", args: ["a", "a"], expected: true },
    ],
  },
  26: {
    isClassBased: false,
    functionName: "minSubArrayLen",
    starterCodePython: fnStarter("minSubArrayLen(target: int, nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [7, [2, 3, 1, 2, 4, 3]], expected: 2 },
      { name: "Example 2", args: [4, [1, 4, 4]], expected: 1 },
    ],
    hiddenTests: [
      { name: "Impossible", args: [11, [1, 1, 1, 1, 1, 1, 1, 1]], expected: 0 },
      { name: "Whole array", args: [15, [1, 2, 3, 4, 5]], expected: 5 },
      { name: "Single element", args: [5, [5]], expected: 1 },
    ],
  },
  27: {
    isClassBased: false,
    functionName: "findAnagrams",
    starterCodePython: fnStarter("findAnagrams(s: str, p: str) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: ["cbaebabacd", "abc"], expected: [0, 6] },
      { name: "Example 2", args: ["abab", "ab"], expected: [0, 1, 2] },
    ],
    hiddenTests: [
      { name: "p longer than s", args: ["a", "ab"], expected: [] },
      { name: "No match", args: ["abcdef", "xyz"], expected: [] },
      { name: "Repeated chars", args: ["baa", "aa"], expected: [1] },
    ],
  },
  28: {
    isClassBased: false,
    functionName: "minWindow",
    starterCodePython: fnStarter("minWindow(s: str, t: str) -> str"),
    publicTests: [
      { name: "Example 1", args: ["ADOBECODEBANC", "ABC"], expected: "BANC" },
      { name: "Example 2", args: ["a", "a"], expected: "a" },
    ],
    hiddenTests: [
      { name: "Impossible", args: ["a", "aa"], expected: "" },
      { name: "Duplicate t", args: ["aa", "aa"], expected: "aa" },
      { name: "Not found", args: ["abc", "z"], expected: "" },
    ],
  },
  29: {
    isClassBased: false,
    functionName: "maxSlidingWindow",
    starterCodePython: fnStarter("maxSlidingWindow(nums: List[int], k: int) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[1, 3, -1, -3, 5, 3, 6, 7], 3], expected: [3, 3, 5, 5, 6, 7] },
      { name: "Example 2", args: [[1], 1], expected: [1] },
    ],
    hiddenTests: [
      { name: "k equals len", args: [[9, 11], 2], expected: [11] },
      { name: "Decreasing", args: [[5, 4, 3, 2, 1], 2], expected: [5, 4, 3, 2] },
      { name: "All negative", args: [[-7, -8, 7, 5, 7, 1, 6, 0], 4], expected: [7, 7, 7, 7, 7] },
    ],
  },
  30: {
    isClassBased: false,
    functionName: "longestOnes",
    starterCodePython: fnStarter("longestOnes(nums: List[int], k: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2], expected: 6 },
      { name: "Example 2", args: [[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3], expected: 10 },
    ],
    hiddenTests: [
      { name: "Zero k", args: [[0, 0, 1, 1, 0], 0], expected: 2 },
      { name: "All zeros", args: [[0, 0, 0], 2], expected: 2 },
      { name: "All ones", args: [[1, 1, 1], 0], expected: 3 },
    ],
  },

  // Phase 5: Binary Search
  44: {
    isClassBased: false,
    functionName: "searchRange",
    starterCodePython: fnStarter("searchRange(nums: List[int], target: int) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[5, 7, 7, 8, 8, 10], 8], expected: [3, 4] },
      { name: "Not found", args: [[5, 7, 7, 8, 8, 10], 6], expected: [-1, -1] },
    ],
    hiddenTests: [
      { name: "Empty", args: [[], 0], expected: [-1, -1] },
      { name: "Single match", args: [[1], 1], expected: [0, 0] },
      { name: "All same", args: [[2, 2, 2, 2], 2], expected: [0, 3] },
    ],
  },
  45: {
    isClassBased: false,
    functionName: "search",
    starterCodePython: fnStarter("search(nums: List[int], target: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4 },
      { name: "Not found", args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1 },
    ],
    hiddenTests: [
      { name: "Single miss", args: [[1], 0], expected: -1 },
      { name: "Single hit", args: [[1], 1], expected: 0 },
      { name: "Two elements", args: [[3, 1], 1], expected: 1 },
    ],
  },
  46: {
    isClassBased: false,
    functionName: "findMin",
    starterCodePython: fnStarter("findMin(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[3, 4, 5, 1, 2]], expected: 1 },
      { name: "Example 2", args: [[4, 5, 6, 7, 0, 1, 2]], expected: 0 },
    ],
    hiddenTests: [
      { name: "Not rotated", args: [[11, 13, 15, 17]], expected: 11 },
      { name: "Single", args: [[5]], expected: 5 },
      { name: "Two rotated", args: [[2, 1]], expected: 1 },
    ],
  },
  47: {
    isClassBased: false,
    functionName: "searchMatrix",
    starterCodePython: fnStarter("searchMatrix(matrix: List[List[int]], target: int) -> bool"),
    publicTests: [
      {
        name: "Example 1",
        args: [
          [
            [1, 3, 5, 7],
            [10, 11, 16, 20],
            [23, 30, 34, 60],
          ],
          3,
        ],
        expected: true,
      },
      {
        name: "Example 2",
        args: [
          [
            [1, 3, 5, 7],
            [10, 11, 16, 20],
            [23, 30, 34, 60],
          ],
          13,
        ],
        expected: false,
      },
    ],
    hiddenTests: [
      { name: "Single cell hit", args: [[[1]], 1], expected: true },
      { name: "Single cell miss", args: [[[1]], 2], expected: false },
      { name: "Last element", args: [[[1, 3], [5, 7]], 7], expected: true },
    ],
  },
  48: {
    isClassBased: false,
    functionName: "minEatingSpeed",
    starterCodePython: fnStarter("minEatingSpeed(piles: List[int], h: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[3, 6, 7, 11], 8], expected: 4 },
      { name: "Example 2", args: [[30, 11, 23, 4, 20], 5], expected: 30 },
    ],
    hiddenTests: [
      { name: "Example 3", args: [[30, 11, 23, 4, 20], 6], expected: 23 },
      { name: "Single pile", args: [[100], 10], expected: 10 },
      { name: "Large h", args: [[1, 1, 1, 1], 100], expected: 1 },
    ],
  },
  49: {
    isClassBased: false,
    functionName: "findMedianSortedArrays",
    starterCodePython: fnStarter("findMedianSortedArrays(nums1: List[int], nums2: List[int]) -> float"),
    compare: "float",
    publicTests: [
      { name: "Example 1", args: [[1, 3], [2]], expected: 2.0 },
      { name: "Example 2", args: [[1, 2], [3, 4]], expected: 2.5 },
    ],
    hiddenTests: [
      { name: "One empty", args: [[], [1]], expected: 1.0 },
      { name: "Both single", args: [[2], [4]], expected: 3.0 },
      { name: "Negatives", args: [[-5, -3, -1], [-2, 0, 2]], expected: -1.5 },
    ],
  },
  50: {
    isClassBased: false,
    functionName: "splitArray",
    starterCodePython: fnStarter("splitArray(nums: List[int], k: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[7, 2, 5, 10, 8], 2], expected: 18 },
      { name: "Example 2", args: [[1, 2, 3, 4, 5], 2], expected: 9 },
    ],
    hiddenTests: [
      { name: "k equals len", args: [[1, 4, 4], 3], expected: 4 },
      { name: "k equals 1", args: [[1, 2, 3, 4], 1], expected: 10 },
      { name: "Zeros", args: [[0, 0, 0], 2], expected: 0 },
    ],
  },

  // Phase 7: Monotonic Stack & Design
  62: {
    isClassBased: true,
    functionName: "MinStack",
    starterCodePython: `class MinStack:
    def __init__(self) -> None:
        pass

    def push(self, val: int) -> None:
        pass

    def pop(self) -> None:
        pass

    def top(self) -> int:
        pass

    def getMin(self) -> int:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["MinStack", "push", "push", "push", "getMin", "pop", "top", "getMin"],
        args: [[], [-2], [0], [-3], [], [], [], []],
        expected: [null, null, null, null, -3, null, 0, -2],
      },
    ],
    hiddenTests: [
      {
        name: "Duplicate mins",
        ops: ["MinStack", "push", "push", "getMin", "pop", "getMin"],
        args: [[], [1], [1], [], [], []],
        expected: [null, null, null, 1, null, 1],
      },
      {
        name: "Decreasing then pop",
        ops: ["MinStack", "push", "push", "push", "pop", "getMin", "pop", "getMin"],
        args: [[], [5], [3], [1], [], [], [], []],
        expected: [null, null, null, null, null, 3, null, 5],
      },
    ],
  },
  63: {
    isClassBased: false,
    functionName: "evalRPN",
    starterCodePython: fnStarter("evalRPN(tokens: List[str]) -> int"),
    publicTests: [
      { name: "Example 1", args: [["2", "1", "+", "3", "*"]], expected: 9 },
      { name: "Example 2", args: [["4", "13", "5", "/", "+"]], expected: 6 },
    ],
    hiddenTests: [
      {
        name: "Negative division truncates toward zero",
        args: [["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"]],
        expected: 22,
      },
      { name: "Single number", args: [["42"]], expected: 42 },
      { name: "Neg truncation", args: [["6", "-132", "/"]], expected: 0 },
    ],
  },
  64: {
    isClassBased: false,
    functionName: "dailyTemperatures",
    starterCodePython: fnStarter("dailyTemperatures(temperatures: List[int]) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[73, 74, 75, 71, 69, 72, 76, 73]], expected: [1, 1, 4, 2, 1, 1, 0, 0] },
      { name: "Example 2", args: [[30, 40, 50, 60]], expected: [1, 1, 1, 0] },
    ],
    hiddenTests: [
      { name: "Decreasing", args: [[60, 50, 40]], expected: [0, 0, 0] },
      { name: "All equal", args: [[50, 50, 50]], expected: [0, 0, 0] },
      { name: "Single", args: [[70]], expected: [0] },
    ],
  },
  66: {
    isClassBased: false,
    functionName: "nextGreaterElements",
    starterCodePython: fnStarter("nextGreaterElements(nums: List[int]) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[1, 2, 1]], expected: [2, -1, 2] },
      { name: "Example 2", args: [[1, 2, 3, 4, 3]], expected: [2, 3, 4, -1, 4] },
    ],
    hiddenTests: [
      { name: "All equal", args: [[5, 5, 5]], expected: [-1, -1, -1] },
      { name: "Decreasing", args: [[5, 4, 3, 2, 1]], expected: [-1, 5, 5, 5, 5] },
      { name: "Single", args: [[1]], expected: [-1] },
    ],
  },
  67: {
    isClassBased: false,
    functionName: "largestRectangleArea",
    starterCodePython: fnStarter("largestRectangleArea(heights: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[2, 1, 5, 6, 2, 3]], expected: 10 },
      { name: "Example 2", args: [[2, 4]], expected: 4 },
    ],
    hiddenTests: [
      { name: "Single", args: [[5]], expected: 5 },
      { name: "All zeros", args: [[0, 0, 0]], expected: 0 },
      { name: "Increasing", args: [[1, 2, 3, 4, 5]], expected: 9 },
    ],
  },
  68: {
    isClassBased: false,
    functionName: "carFleet",
    starterCodePython: fnStarter("carFleet(target: int, position: List[int], speed: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [12, [10, 8, 0, 5, 3], [2, 4, 1, 1, 3]], expected: 3 },
      { name: "Example 2", args: [10, [3], [3]], expected: 1 },
    ],
    hiddenTests: [
      { name: "All merge", args: [100, [0, 2, 4], [4, 2, 1]], expected: 1 },
      { name: "No merge", args: [10, [0, 5], [1, 2]], expected: 2 },
      { name: "Exact tie at target", args: [10, [6, 8], [3, 2]], expected: 2 },
    ],
  },
  69: {
    isClassBased: true,
    functionName: "StockSpanner",
    starterCodePython: `class StockSpanner:
    def __init__(self) -> None:
        pass

    def next(self, price: int) -> int:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["StockSpanner", "next", "next", "next", "next", "next", "next", "next"],
        args: [[], [100], [80], [60], [70], [60], [75], [85]],
        expected: [null, 1, 1, 1, 2, 1, 4, 6],
      },
    ],
    hiddenTests: [
      {
        name: "Strictly increasing",
        ops: ["StockSpanner", "next", "next", "next", "next"],
        args: [[], [10], [20], [30], [40]],
        expected: [null, 1, 2, 3, 4],
      },
      {
        name: "Equal prices",
        ops: ["StockSpanner", "next", "next", "next"],
        args: [[], [50], [50], [50]],
        expected: [null, 1, 2, 3],
      },
    ],
  },
  70: {
    isClassBased: false,
    functionName: "removeKdigits",
    starterCodePython: fnStarter("removeKdigits(num: str, k: int) -> str"),
    publicTests: [
      { name: "Example 1", args: ["1432219", 3], expected: "1219" },
      { name: "Leading zeros", args: ["10200", 1], expected: "200" },
    ],
    hiddenTests: [
      { name: "Remove all", args: ["10", 2], expected: "0" },
      { name: "Increasing", args: ["12345", 2], expected: "123" },
      { name: "All zeros result", args: ["10001", 2], expected: "0" },
    ],
  },

  // Phase 9: Binary Trees
  85: {
    isClassBased: false,
    functionName: "levelOrder",
    starterCodePython: fnStarter("levelOrder(root: Optional[TreeNode]) -> List[List[int]]"),
    inputKind: "tree_arg0",
    publicTests: [
      { name: "Example 1", args: [[3, 9, 20, null, null, 15, 7]], expected: [[3], [9, 20], [15, 7]] },
      { name: "Single node", args: [[1]], expected: [[1]] },
    ],
    hiddenTests: [
      { name: "Empty tree", args: [[]], expected: [] },
      { name: "Left skewed", args: [[1, 2, null, 3]], expected: [[1], [2], [3]] },
      { name: "Complete", args: [[1, 2, 3, 4, 5, 6, 7]], expected: [[1], [2, 3], [4, 5, 6, 7]] },
    ],
  },
  88: {
    isClassBased: false,
    functionName: "lowestCommonAncestor",
    starterCodePython: fnStarter("lowestCommonAncestor(root: TreeNode, p: TreeNode, q: TreeNode) -> TreeNode"),
    inputKind: "lca_tree",
    publicTests: [
      { name: "Example 1", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 1], expected: 3 },
      { name: "Ancestor is p", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 4], expected: 5 },
    ],
    hiddenTests: [
      { name: "Two nodes", args: [[1, 2], 1, 2], expected: 1 },
      { name: "Deep leaves", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 7, 4], expected: 2 },
      { name: "Opposite subtrees", args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 6, 8], expected: 3 },
    ],
  },
  89: {
    isClassBased: false,
    functionName: "rightSideView",
    starterCodePython: fnStarter("rightSideView(root: Optional[TreeNode]) -> List[int]"),
    inputKind: "tree_arg0",
    publicTests: [
      { name: "Example 1", args: [[1, 2, 3, null, 5, null, 4]], expected: [1, 3, 4] },
      { name: "Two nodes", args: [[1, null, 3]], expected: [1, 3] },
    ],
    hiddenTests: [
      { name: "Empty", args: [[]], expected: [] },
      { name: "Left deeper than right", args: [[1, 2, 3, 4]], expected: [1, 3, 4] },
      { name: "Single", args: [[1]], expected: [1] },
    ],
  },
  90: {
    isClassBased: false,
    functionName: "maxPathSum",
    starterCodePython: fnStarter("maxPathSum(root: Optional[TreeNode]) -> int"),
    inputKind: "tree_arg0",
    publicTests: [
      { name: "Example 1", args: [[1, 2, 3]], expected: 6 },
      { name: "Example 2", args: [[-10, 9, 20, null, null, 15, 7]], expected: 42 },
    ],
    hiddenTests: [
      { name: "Single negative", args: [[-3]], expected: -3 },
      { name: "All negative", args: [[-2, -1]], expected: -1 },
      { name: "Skip negative child", args: [[2, -1]], expected: 2 },
    ],
  },

  // Phase 10: BSTIterator (extra class-based)
  98: {
    isClassBased: true,
    functionName: "BSTIterator",
    initTreeArg0: true,
    starterCodePython: `class BSTIterator:
    def __init__(self, root: Optional[TreeNode]) -> None:
        pass

    def next(self) -> int:
        pass

    def hasNext(self) -> bool:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["BSTIterator", "next", "next", "hasNext", "next", "hasNext", "next", "hasNext", "next", "hasNext"],
        args: [[[7, 3, 15, null, null, 9, 20]], [], [], [], [], [], [], [], [], []],
        expected: [null, 3, 7, true, 9, true, 15, true, 20, false],
      },
    ],
    hiddenTests: [
      {
        name: "Single node",
        ops: ["BSTIterator", "hasNext", "next", "hasNext"],
        args: [[[5]], [], [], []],
        expected: [null, true, 5, false],
      },
    ],
  },

  // Phase 11: Heaps & Priority Queue
  101: {
    isClassBased: true,
    functionName: "KthLargest",
    starterCodePython: `class KthLargest:
    def __init__(self, k: int, nums: List[int]) -> None:
        pass

    def add(self, val: int) -> int:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["KthLargest", "add", "add", "add", "add", "add"],
        args: [[3, [4, 5, 8, 2]], [3], [5], [10], [9], [4]],
        expected: [null, 4, 5, 5, 8, 8],
      },
    ],
    hiddenTests: [
      {
        name: "Empty initial",
        ops: ["KthLargest", "add", "add", "add"],
        args: [[1, []], [-3], [-2], [-4]],
        expected: [null, -3, -2, -2],
      },
    ],
  },
  102: {
    isClassBased: false,
    functionName: "findKthLargest",
    starterCodePython: fnStarter("findKthLargest(nums: List[int], k: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[3, 2, 1, 5, 6, 4], 2], expected: 5 },
      { name: "Example 2", args: [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], expected: 4 },
    ],
    hiddenTests: [
      { name: "k=1", args: [[1], 1], expected: 1 },
      { name: "Negatives", args: [[-1, -2, -3], 2], expected: -2 },
      { name: "Duplicates", args: [[7, 7, 7, 7], 3], expected: 7 },
    ],
  },
  104: {
    isClassBased: false,
    functionName: "kClosest",
    starterCodePython: fnStarter("kClosest(points: List[List[int]], k: int) -> List[List[int]]"),
    compare: "unordered_list",
    publicTests: [
      { name: "Example 1", args: [[[1, 3], [-2, 2]], 1], expected: [[-2, 2]] },
      { name: "Example 2", args: [[[3, 3], [5, -1], [-2, 4]], 2], expected: [[3, 3], [-2, 4]] },
    ],
    hiddenTests: [
      { name: "Origin included", args: [[[0, 1], [1, 0], [0, 0]], 1], expected: [[0, 0]] },
      { name: "All points", args: [[[1, 1], [2, 2]], 2], expected: [[1, 1], [2, 2]] },
    ],
  },
  105: {
    isClassBased: false,
    functionName: "leastInterval",
    starterCodePython: fnStarter("leastInterval(tasks: List[str], n: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [["A", "A", "A", "B", "B", "B"], 2], expected: 8 },
      { name: "Zero cooldown", args: [["A", "A", "A", "B", "B", "B"], 0], expected: 6 },
    ],
    hiddenTests: [
      { name: "Example 3", args: [["A", "A", "A", "A", "A", "A", "B", "C", "D", "E", "F", "G"], 2], expected: 16 },
      { name: "Single task", args: [["A"], 5], expected: 1 },
      { name: "All distinct", args: [["A", "B", "C", "D"], 3], expected: 4 },
    ],
  },
  106: {
    isClassBased: true,
    functionName: "MedianFinder",
    floatCompare: true,
    starterCodePython: `class MedianFinder:
    def __init__(self) -> None:
        pass

    def addNum(self, num: int) -> None:
        pass

    def findMedian(self) -> float:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["MedianFinder", "addNum", "addNum", "findMedian", "addNum", "findMedian"],
        args: [[], [1], [2], [], [3], []],
        expected: [null, null, null, 1.5, null, 2.0],
      },
    ],
    hiddenTests: [
      {
        name: "Negatives and unsorted",
        ops: ["MedianFinder", "addNum", "findMedian", "addNum", "findMedian", "addNum", "findMedian"],
        args: [[], [-1], [], [-2], [], [-3], []],
        expected: [null, null, -1.0, null, -1.5, null, -2.0],
      },
    ],
  },
  107: {
    isClassBased: false,
    functionName: "mergeKLists",
    starterCodePython: fnStarter("mergeKLists(lists: List[Optional[ListNode]]) -> Optional[ListNode]"),
    inputKind: "linked_list_array",
    publicTests: [
      { name: "Example 1", args: [[[1, 4, 5], [1, 3, 4], [2, 6]]], expected: [1, 1, 2, 3, 4, 4, 5, 6] },
      { name: "Empty outer", args: [[]], expected: [] },
    ],
    hiddenTests: [
      { name: "List of empty", args: [[[]]], expected: [] },
      { name: "Mixed empty", args: [[[], [1], []]], expected: [1] },
      { name: "Negatives", args: [[[-2, -1], [-3, 0]]], expected: [-3, -2, -1, 0] },
    ],
  },
  108: {
    isClassBased: false,
    functionName: "smallestRange",
    starterCodePython: fnStarter("smallestRange(nums: List[List[int]]) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[[4, 10, 15, 24, 26], [0, 9, 12, 20], [5, 18, 22, 30]]], expected: [20, 24] },
      { name: "Example 2", args: [[[1, 2, 3], [1, 2, 3], [1, 2, 3]]], expected: [1, 1] },
    ],
    hiddenTests: [
      { name: "Single list", args: [[[1, 2, 3]]], expected: [1, 1] },
      { name: "Disjoint", args: [[[1, 5], [10, 15]]], expected: [5, 10] },
    ],
  },
  109: {
    isClassBased: false,
    functionName: "maxPerformance",
    starterCodePython: fnStarter("maxPerformance(n: int, speed: List[int], efficiency: List[int], k: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [6, [2, 10, 3, 1, 5, 8], [5, 4, 3, 9, 7, 2], 2], expected: 60 },
      { name: "Example 2", args: [6, [2, 10, 3, 1, 5, 8], [5, 4, 3, 9, 7, 2], 3], expected: 68 },
    ],
    hiddenTests: [
      { name: "Example 3", args: [6, [2, 10, 3, 1, 5, 8], [5, 4, 3, 9, 7, 2], 4], expected: 72 },
      { name: "k=1", args: [3, [2, 8, 2], [2, 7, 1], 1], expected: 56 },
    ],
  },
  110: {
    isClassBased: false,
    functionName: "getOrder",
    starterCodePython: fnStarter("getOrder(tasks: List[List[int]]) -> List[int]"),
    publicTests: [
      { name: "Example 1", args: [[[1, 2], [2, 4], [3, 2], [4, 1]]], expected: [0, 2, 3, 1] },
      { name: "Example 2", args: [[[7, 10], [7, 12], [7, 5], [7, 4], [7, 2]]], expected: [4, 3, 2, 0, 1] },
    ],
    hiddenTests: [
      { name: "Idle gap", args: [[[1, 2], [10, 3]]], expected: [0, 1] },
      { name: "Tie break by index", args: [[[1, 3], [1, 3], [1, 3]]], expected: [0, 1, 2] },
    ],
  },

  // Phase 13: Graphs (BFS & DFS)
  122: {
    isClassBased: false,
    functionName: "numIslands",
    starterCodePython: fnStarter("numIslands(grid: List[List[str]]) -> int"),
    publicTests: [
      {
        name: "Example 1",
        args: [
          [
            ["1", "1", "1", "1", "0"],
            ["1", "1", "0", "1", "0"],
            ["1", "1", "0", "0", "0"],
            ["0", "0", "0", "0", "0"],
          ],
        ],
        expected: 1,
      },
      {
        name: "Example 2",
        args: [
          [
            ["1", "1", "0", "0", "0"],
            ["1", "1", "0", "0", "0"],
            ["0", "0", "1", "0", "0"],
            ["0", "0", "0", "1", "1"],
          ],
        ],
        expected: 3,
      },
    ],
    hiddenTests: [
      { name: "All water", args: [[["0", "0"], ["0", "0"]]], expected: 0 },
      { name: "Single land", args: [[["1"]]], expected: 1 },
      { name: "Checkerboard", args: [[["1", "0"], ["0", "1"]]], expected: 2 },
    ],
  },
  123: {
    isClassBased: false,
    functionName: "maxAreaOfIsland",
    starterCodePython: fnStarter("maxAreaOfIsland(grid: List[List[int]]) -> int"),
    publicTests: [
      {
        name: "Example 1",
        args: [
          [
            [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0],
            [0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0],
            [0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
          ],
        ],
        expected: 6,
      },
      { name: "No island", args: [[[0, 0, 0, 0, 0, 0, 0, 0]]], expected: 0 },
    ],
    hiddenTests: [
      { name: "Single cell", args: [[[1]]], expected: 1 },
      { name: "Full grid", args: [[[1, 1], [1, 1]]], expected: 4 },
    ],
  },
  124: {
    isClassBased: false,
    functionName: "cloneGraph",
    starterCodePython: fnStarter("cloneGraph(node: Optional[Node]) -> Optional[Node]"),
    inputKind: "graph",
    publicTests: [
      { name: "Example 1", args: [[[2, 4], [1, 3], [2, 4], [1, 3]]], expected: [[2, 4], [1, 3], [2, 4], [1, 3]] },
      { name: "Single node", args: [[[]]], expected: [[]] },
    ],
    hiddenTests: [
      { name: "Empty graph", args: [[]], expected: [] },
      { name: "Two nodes", args: [[[2], [1]]], expected: [[2], [1]] },
    ],
  },
  125: {
    isClassBased: false,
    functionName: "orangesRotting",
    starterCodePython: fnStarter("orangesRotting(grid: List[List[int]]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], expected: 4 },
      { name: "Impossible", args: [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], expected: -1 },
    ],
    hiddenTests: [
      { name: "Already rotten", args: [[[0, 2]]], expected: 0 },
      { name: "No oranges", args: [[[0]]], expected: 0 },
      { name: "Fresh only", args: [[[1]]], expected: -1 },
    ],
  },
  127: {
    isClassBased: false,
    functionName: "pacificAtlantic",
    starterCodePython: fnStarter("pacificAtlantic(heights: List[List[int]]) -> List[List[int]]"),
    compare: "unordered_list",
    publicTests: [
      {
        name: "Example 1",
        args: [
          [
            [1, 2, 2, 3, 5],
            [3, 2, 3, 4, 4],
            [2, 4, 5, 3, 1],
            [6, 7, 1, 4, 5],
            [5, 1, 1, 2, 4],
          ],
        ],
        expected: [
          [0, 4],
          [1, 3],
          [1, 4],
          [2, 2],
          [3, 0],
          [3, 1],
          [4, 0],
        ],
      },
      { name: "Single cell", args: [[[1]]], expected: [[0, 0]] },
    ],
    hiddenTests: [
      { name: "Flat 2x2", args: [[[1, 1], [1, 1]]], expected: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    ],
  },
  128: {
    isClassBased: false,
    functionName: "solve",
    starterCodePython: fnStarter("solve(board: List[List[str]]) -> None", "Modify board in-place."),
    inputKind: "in_place_arg0",
    publicTests: [
      {
        name: "Example 1",
        args: [
          [
            ["X", "X", "X", "X"],
            ["X", "O", "O", "X"],
            ["X", "X", "O", "X"],
            ["X", "O", "X", "X"],
          ],
        ],
        expected: [
          ["X", "X", "X", "X"],
          ["X", "X", "X", "X"],
          ["X", "X", "X", "X"],
          ["X", "O", "X", "X"],
        ],
      },
      { name: "Single O", args: [[["O"]]], expected: [["O"]] },
    ],
    hiddenTests: [
      {
        name: "Border connected",
        args: [
          [
            ["O", "O", "O"],
            ["O", "O", "O"],
            ["O", "O", "O"],
          ],
        ],
        expected: [
          ["O", "O", "O"],
          ["O", "O", "O"],
          ["O", "O", "O"],
        ],
      },
    ],
  },
  129: {
    isClassBased: false,
    functionName: "updateMatrix",
    starterCodePython: fnStarter("updateMatrix(mat: List[List[int]]) -> List[List[int]]"),
    publicTests: [
      { name: "Example 1", args: [[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], expected: [[0, 0, 0], [0, 1, 0], [0, 0, 0]] },
      { name: "Example 2", args: [[[0, 0, 0], [0, 1, 0], [1, 1, 1]]], expected: [[0, 0, 0], [0, 1, 0], [1, 2, 1]] },
    ],
    hiddenTests: [
      { name: "Single zero", args: [[[0]]], expected: [[0]] },
      { name: "Corner zero", args: [[[0, 1, 1], [1, 1, 1]]], expected: [[0, 1, 2], [1, 2, 3]] },
    ],
  },
  130: {
    isClassBased: false,
    functionName: "ladderLength",
    starterCodePython: fnStarter("ladderLength(beginWord: str, endWord: str, wordList: List[str]) -> int"),
    publicTests: [
      { name: "Example 1", args: ["hit", "cog", ["hot", "dot", "dog", "lot", "log", "cog"]], expected: 5 },
      { name: "No endWord", args: ["hit", "cog", ["hot", "dot", "dog", "lot", "log"]], expected: 0 },
    ],
    hiddenTests: [
      { name: "One step", args: ["a", "c", ["a", "b", "c"]], expected: 2 },
      { name: "Disconnected", args: ["hot", "dog", ["hot", "dog"]], expected: 0 },
    ],
  },

  // Phase 16: 1D DP
  153: {
    isClassBased: false,
    functionName: "rob",
    starterCodePython: fnStarter("rob(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 2, 3, 1]], expected: 4 },
      { name: "Example 2", args: [[2, 7, 9, 3, 1]], expected: 12 },
    ],
    hiddenTests: [
      { name: "Single", args: [[5]], expected: 5 },
      { name: "Two", args: [[2, 1]], expected: 2 },
      { name: "All zeros", args: [[0, 0, 0, 0]], expected: 0 },
    ],
  },
  154: {
    isClassBased: false,
    functionName: "rob",
    starterCodePython: fnStarter("rob(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[2, 3, 2]], expected: 3 },
      { name: "Example 2", args: [[1, 2, 3, 1]], expected: 4 },
    ],
    hiddenTests: [
      { name: "Example 3", args: [[1, 2, 3]], expected: 3 },
      { name: "Single", args: [[7]], expected: 7 },
      { name: "Two", args: [[4, 9]], expected: 9 },
    ],
  },
  155: {
    isClassBased: false,
    functionName: "numDecodings",
    starterCodePython: fnStarter("numDecodings(s: str) -> int"),
    publicTests: [
      { name: "Example 1", args: ["12"], expected: 2 },
      { name: "Example 2", args: ["226"], expected: 3 },
    ],
    hiddenTests: [
      { name: "Leading zero", args: ["06"], expected: 0 },
      { name: "Valid zero", args: ["10"], expected: 1 },
      { name: "Double zero", args: ["100"], expected: 0 },
    ],
  },
  156: {
    isClassBased: false,
    functionName: "coinChange",
    starterCodePython: fnStarter("coinChange(coins: List[int], amount: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 2, 5], 11], expected: 3 },
      { name: "Impossible", args: [[2], 3], expected: -1 },
    ],
    hiddenTests: [
      { name: "Zero amount", args: [[1], 0], expected: 0 },
      { name: "Greedy fails", args: [[1, 3, 4], 6], expected: 2 },
      { name: "Single coin", args: [[5], 15], expected: 3 },
    ],
  },
  157: {
    isClassBased: false,
    functionName: "lengthOfLIS",
    starterCodePython: fnStarter("lengthOfLIS(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[10, 9, 2, 5, 3, 7, 101, 18]], expected: 4 },
      { name: "Example 2", args: [[0, 1, 0, 3, 2, 3]], expected: 4 },
    ],
    hiddenTests: [
      { name: "All equal", args: [[7, 7, 7, 7, 7]], expected: 1 },
      { name: "Decreasing", args: [[5, 4, 3, 2, 1]], expected: 1 },
      { name: "Single", args: [[42]], expected: 1 },
    ],
  },
  158: {
    isClassBased: false,
    functionName: "wordBreak",
    starterCodePython: fnStarter("wordBreak(s: str, wordDict: List[str]) -> bool"),
    publicTests: [
      { name: "Example 1", args: ["leetcode", ["leet", "code"]], expected: true },
      { name: "Example 2", args: ["applepenapple", ["apple", "pen"]], expected: true },
    ],
    hiddenTests: [
      { name: "Impossible", args: ["catsandog", ["cats", "dog", "sand", "and", "cat"]], expected: false },
      { name: "Single char", args: ["a", ["a"]], expected: true },
      { name: "Reuse word", args: ["aaaa", ["aa"]], expected: true },
    ],
  },
  159: {
    isClassBased: false,
    functionName: "maxSubarraySumCircular",
    starterCodePython: fnStarter("maxSubarraySumCircular(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, -2, 3, -2]], expected: 3 },
      { name: "Example 2", args: [[5, -3, 5]], expected: 10 },
    ],
    hiddenTests: [
      { name: "All negative", args: [[-3, -2, -3]], expected: -2 },
      { name: "Single", args: [[4]], expected: 4 },
      { name: "Wrap around", args: [[3, -1, 2, -1]], expected: 4 },
    ],
  },
  160: {
    isClassBased: false,
    functionName: "maxAlternatingSum",
    starterCodePython: fnStarter("maxAlternatingSum(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[4, 2, 5, 3]], expected: 7 },
      { name: "Example 2", args: [[5, 6, 7, 8]], expected: 8 },
    ],
    hiddenTests: [
      { name: "Example 3", args: [[6, 2, 1, 2, 4, 5]], expected: 10 },
      { name: "Single", args: [[9]], expected: 9 },
    ],
  },

  // Phase 17: 2D DP
  161: {
    isClassBased: false,
    functionName: "uniquePaths",
    starterCodePython: fnStarter("uniquePaths(m: int, n: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [3, 7], expected: 28 },
      { name: "Example 2", args: [3, 2], expected: 3 },
    ],
    hiddenTests: [
      { name: "1x1", args: [1, 1], expected: 1 },
      { name: "1x5", args: [1, 5], expected: 1 },
      { name: "4x4", args: [4, 4], expected: 20 },
    ],
  },
  162: {
    isClassBased: false,
    functionName: "uniquePathsWithObstacles",
    starterCodePython: fnStarter("uniquePathsWithObstacles(obstacleGrid: List[List[int]]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[[0, 0, 0], [0, 1, 0], [0, 0, 0]]], expected: 2 },
      { name: "Example 2", args: [[[0, 1], [0, 0]]], expected: 1 },
    ],
    hiddenTests: [
      { name: "Start blocked", args: [[[1, 0], [0, 0]]], expected: 0 },
      { name: "End blocked", args: [[[0, 0], [0, 1]]], expected: 0 },
      { name: "Single clear", args: [[[0]]], expected: 1 },
    ],
  },
  163: {
    isClassBased: false,
    functionName: "minPathSum",
    starterCodePython: fnStarter("minPathSum(grid: List[List[int]]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[[1, 3, 1], [1, 5, 1], [4, 2, 1]]], expected: 7 },
      { name: "Example 2", args: [[[1, 2, 3], [4, 5, 6]]], expected: 12 },
    ],
    hiddenTests: [
      { name: "Single cell", args: [[[5]]], expected: 5 },
      { name: "Single row", args: [[[1, 2, 3]]], expected: 6 },
    ],
  },
  164: {
    isClassBased: false,
    functionName: "longestCommonSubsequence",
    starterCodePython: fnStarter("longestCommonSubsequence(text1: str, text2: str) -> int"),
    publicTests: [
      { name: "Example 1", args: ["abcde", "ace"], expected: 3 },
      { name: "Example 2", args: ["abc", "abc"], expected: 3 },
    ],
    hiddenTests: [
      { name: "No common", args: ["abc", "def"], expected: 0 },
      { name: "Single match", args: ["a", "a"], expected: 1 },
      { name: "Reversed", args: ["abc", "cba"], expected: 1 },
    ],
  },
  165: {
    isClassBased: false,
    functionName: "minDistance",
    starterCodePython: fnStarter("minDistance(word1: str, word2: str) -> int"),
    publicTests: [
      { name: "Example 1", args: ["horse", "ros"], expected: 3 },
      { name: "Example 2", args: ["intention", "execution"], expected: 5 },
    ],
    hiddenTests: [
      { name: "Empty first", args: ["", "abc"], expected: 3 },
      { name: "Identical", args: ["same", "same"], expected: 0 },
      { name: "Both empty", args: ["", ""], expected: 0 },
    ],
  },
  166: {
    isClassBased: false,
    functionName: "canPartition",
    starterCodePython: fnStarter("canPartition(nums: List[int]) -> bool"),
    publicTests: [
      { name: "Example 1", args: [[1, 5, 11, 5]], expected: true },
      { name: "Example 2", args: [[1, 2, 3, 5]], expected: false },
    ],
    hiddenTests: [
      { name: "Single", args: [[1]], expected: false },
      { name: "Equal pair", args: [[2, 2]], expected: true },
      { name: "Odd sum", args: [[1, 2, 4]], expected: false },
    ],
  },
  167: {
    isClassBased: false,
    functionName: "findTargetSumWays",
    starterCodePython: fnStarter("findTargetSumWays(nums: List[int], target: int) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 1, 1, 1, 1], 3], expected: 5 },
      { name: "Example 2", args: [[1], 1], expected: 1 },
    ],
    hiddenTests: [
      { name: "Zeros", args: [[0, 0, 0, 0, 0, 0, 0, 0, 1], 1], expected: 256 },
      { name: "Impossible", args: [[1, 2], 4], expected: 0 },
    ],
  },
  168: {
    isClassBased: false,
    functionName: "change",
    starterCodePython: fnStarter("change(amount: int, coins: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [5, [1, 2, 5]], expected: 4 },
      { name: "Example 2", args: [3, [2]], expected: 0 },
    ],
    hiddenTests: [
      { name: "Zero amount", args: [0, [1, 2]], expected: 1 },
      { name: "Exact coin", args: [10, [10]], expected: 1 },
    ],
  },
  169: {
    isClassBased: false,
    functionName: "maxProfit",
    starterCodePython: fnStarter("maxProfit(prices: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[1, 2, 3, 0, 2]], expected: 3 },
      { name: "Single day", args: [[1]], expected: 0 },
    ],
    hiddenTests: [
      { name: "Decreasing", args: [[5, 4, 3, 2, 1]], expected: 0 },
      { name: "Two transactions", args: [[1, 2, 4, 2, 5, 7, 2, 4, 9, 0]], expected: 11 },
    ],
  },
  170: {
    isClassBased: false,
    functionName: "maxCoins",
    starterCodePython: fnStarter("maxCoins(nums: List[int]) -> int"),
    publicTests: [
      { name: "Example 1", args: [[3, 1, 5, 8]], expected: 167 },
      { name: "Example 2", args: [[1, 5]], expected: 10 },
    ],
    hiddenTests: [
      { name: "Single", args: [[7]], expected: 7 },
      { name: "With zero", args: [[0, 5, 0]], expected: 5 },
    ],
  },

  // Phase 18: Trie & WordDictionary (extra class-based)
  171: {
    isClassBased: true,
    functionName: "Trie",
    starterCodePython: `class Trie:
    def __init__(self) -> None:
        pass

    def insert(self, word: str) -> None:
        pass

    def search(self, word: str) -> bool:
        pass

    def startsWith(self, prefix: str) -> bool:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["Trie", "insert", "search", "search", "startsWith", "insert", "search"],
        args: [[], ["apple"], ["apple"], ["app"], ["app"], ["app"], ["app"]],
        expected: [null, null, true, false, true, null, true],
      },
    ],
    hiddenTests: [
      {
        name: "Empty search",
        ops: ["Trie", "search", "startsWith"],
        args: [[], ["a"], ["a"]],
        expected: [null, false, false],
      },
    ],
  },
  172: {
    isClassBased: true,
    functionName: "WordDictionary",
    starterCodePython: `class WordDictionary:
    def __init__(self) -> None:
        pass

    def addWord(self, word: str) -> None:
        pass

    def search(self, word: str) -> bool:
        pass
`,
    publicTests: [
      {
        name: "Example 1",
        ops: ["WordDictionary", "addWord", "addWord", "addWord", "search", "search", "search", "search"],
        args: [[], ["bad"], ["dad"], ["mad"], ["pad"], ["bad"], [".ad"], ["b.."]],
        expected: [null, null, null, null, false, true, true, true],
      },
    ],
    hiddenTests: [
      {
        name: "Wildcards and length mismatch",
        ops: ["WordDictionary", "addWord", "search", "search", "search"],
        args: [[], ["a"], ["."], ["a."], [".."]],
        expected: [null, null, true, false, false],
      },
    ],
  },
};

function slugToCamelCase(slug: string): string {
  const parts = slug.split("-").filter(Boolean);
  if (parts.length === 0) return "solve";
  const camel = parts
    .map((part, idx) =>
      idx === 0 ? part.toLowerCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
    )
    .join("");
  return /^[0-9]/.test(camel) ? `solve${camel}` : camel;
}

function buildFallbackSpec(problemId: number): {
  functionName: string;
  isClassBased: boolean;
  starterCodePython: string;
  publicTests: FunctionTestCase[];
  hiddenTests: FunctionTestCase[];
} {
  const problem = getDSAProblemById(problemId) as ProblemWithOptionalExamples | null;
  if (!problem) {
    return {
      functionName: "solve",
      isClassBased: false,
      starterCodePython: fnStarter("solve(*args)"),
      publicTests: [],
      hiddenTests: [],
    };
  }

  const functionName = slugToCamelCase(problem.slug);
  const starterCodePython = fnStarter(`${functionName}(*args)`, problem.title);

  if (Array.isArray(problem.examples) && problem.examples.length > 0) {
    const mapped: FunctionTestCase[] = problem.examples.map((ex, idx) => ({
      name: ex.name ?? `Example ${idx + 1}`,
      args: Array.isArray(ex.args) ? ex.args : ex.input !== undefined ? [ex.input] : [],
      expected: ex.expected ?? null,
    }));
    return {
      functionName,
      isClassBased: false,
      starterCodePython,
      publicTests: mapped,
      hiddenTests: mapped.slice(0, 1).map((tc, idx) => ({
        ...tc,
        name: `Fallback Check ${idx + 1}`,
      })),
    };
  }

  return {
    functionName,
    isClassBased: false,
    starterCodePython,
    publicTests: [{ name: "Smoke Check", args: [], expected: null }],
    hiddenTests: [{ name: "Fallback Check", args: [], expected: null }],
  };
}

export function getProblemSandboxConfig(problemId: number): ProblemSandboxConfig {
  const curated = CURATED_SPECS[problemId];
  if (curated) {
    return {
      problemId,
      functionName: curated.functionName,
      isClassBased: curated.isClassBased,
      hasFullSuite: true,
      publicTestsCount: curated.publicTests.length,
      hiddenTestsCount: curated.hiddenTests.length,
      starterCodePython: curated.starterCodePython,
    };
  }

  const fallback = buildFallbackSpec(problemId);
  return {
    problemId,
    functionName: fallback.functionName,
    isClassBased: fallback.isClassBased,
    hasFullSuite: false,
    publicTestsCount: fallback.publicTests.length,
    hiddenTestsCount: fallback.hiddenTests.length,
    starterCodePython: fallback.starterCodePython,
  };
}

const PYTHON_PREAMBLE = `import copy
import functools
import heapq
import itertools
import json
import math
import re
import sys
import bisect
import collections
from collections import Counter, defaultdict, deque
from typing import Any, Dict, List, Optional, Set, Tuple


class ListNode:
    def __init__(self, val: int = 0, next: Optional["ListNode"] = None) -> None:
        self.val = val
        self.next = next


class TreeNode:
    def __init__(
        self,
        val: int = 0,
        left: Optional["TreeNode"] = None,
        right: Optional["TreeNode"] = None,
    ) -> None:
        self.val = val
        self.left = left
        self.right = right


class Node:
    def __init__(self, val: int = 0, neighbors: Optional[List["Node"]] = None) -> None:
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []


def build_linked_list(values: Optional[List[int]]) -> Optional[ListNode]:
    if not values:
        return None
    dummy = ListNode(0)
    curr = dummy
    for v in values:
        curr.next = ListNode(v)
        curr = curr.next
    return dummy.next


def linked_list_to_list(head: Optional[ListNode]) -> List[int]:
    result: List[int] = []
    seen: Set[int] = set()
    curr = head
    while curr is not None and len(result) < 10000:
        node_id = id(curr)
        if node_id in seen:
            break
        seen.add(node_id)
        result.append(curr.val)
        curr = curr.next
    return result


def build_tree(values: Optional[List[Optional[int]]]) -> Optional[TreeNode]:
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    queue: deque = deque([root])
    idx = 1
    while queue and idx < len(values):
        node = queue.popleft()
        if idx < len(values) and values[idx] is not None:
            node.left = TreeNode(values[idx])
            queue.append(node.left)
        idx += 1
        if idx < len(values) and values[idx] is not None:
            node.right = TreeNode(values[idx])
            queue.append(node.right)
        idx += 1
    return root


def tree_to_list(root: Optional[TreeNode]) -> List[Optional[int]]:
    if root is None:
        return []
    result: List[Optional[int]] = []
    queue: deque = deque([root])
    while queue and len(result) < 10000:
        node = queue.popleft()
        if node is None:
            result.append(None)
        else:
            result.append(node.val)
            queue.append(node.left)
            queue.append(node.right)
    while result and result[-1] is None:
        result.pop()
    return result


def build_graph(adj_list: Optional[List[List[int]]]) -> Optional[Node]:
    if not adj_list:
        return None
    nodes = [Node(i + 1) for i in range(len(adj_list))]
    for i, neighbors in enumerate(adj_list):
        nodes[i].neighbors = [nodes[n - 1] for n in neighbors]
    return nodes[0]


def graph_to_adj_list(node: Optional[Node]) -> List[List[int]]:
    if node is None:
        return []
    visited: Dict[int, Node] = {}
    queue: deque = deque([node])
    visited[node.val] = node
    while queue:
        curr = queue.popleft()
        for nb in curr.neighbors:
            if nb.val not in visited:
                visited[nb.val] = nb
                queue.append(nb)
    max_val = max(visited.keys())
    return [[nb.val for nb in visited[i].neighbors] for i in range(1, max_val + 1)]


def _find_tree_node(root: Optional[TreeNode], val: int) -> Optional[TreeNode]:
    if root is None:
        return None
    if root.val == val:
        return root
    return _find_tree_node(root.left, val) or _find_tree_node(root.right, val)


def _format_val(val: Any) -> str:
    try:
        return json.dumps(val)
    except Exception:
        return repr(val)


def _values_equal(actual: Any, expected: Any, compare_kind: str) -> bool:
    if compare_kind == "float":
        if isinstance(actual, bool) or not isinstance(actual, (int, float)):
            return False
        if isinstance(expected, bool) or not isinstance(expected, (int, float)):
            return False
        return abs(float(actual) - float(expected)) <= 1e-5
    if compare_kind == "unordered_list":
        if not isinstance(actual, list) or not isinstance(expected, list):
            return False
        try:
            return sorted(actual) == sorted(expected)
        except Exception:
            return actual == expected
    if compare_kind == "unordered_nested":
        if not isinstance(actual, list) or not isinstance(expected, list):
            return False
        try:
            return sorted(sorted(x) for x in actual) == sorted(sorted(x) for x in expected)
        except Exception:
            return actual == expected
    if type(actual) is bool or type(expected) is bool:
        return type(actual) is type(expected) and actual == expected
    return actual == expected
`;

export function buildSandboxRunnerScript(
  problemId: number,
  userCode: string,
  mode: "run" | "submit",
): string {
  const curated = CURATED_SPECS[problemId];
  const fallback = curated ? null : buildFallbackSpec(problemId);

  const isClassBased = curated ? curated.isClassBased : false;
  const targetName = curated ? curated.functionName : fallback!.functionName;
  const inputKind: InputKind = curated && !curated.isClassBased ? (curated.inputKind ?? "json") : "json";
  const compareKind: CompareKind = curated && !curated.isClassBased ? (curated.compare ?? "exact") : "exact";
  const initTreeArg0 = curated && curated.isClassBased ? Boolean(curated.initTreeArg0) : false;
  const floatCompare = curated && curated.isClassBased ? Boolean(curated.floatCompare) : false;

  const tests = curated
    ? mode === "submit"
      ? [...curated.publicTests, ...curated.hiddenTests]
      : [...curated.publicTests]
    : mode === "submit"
      ? [...fallback!.publicTests, ...fallback!.hiddenTests]
      : [...fallback!.publicTests];

  const payload = JSON.stringify({
    userCode,
    targetName,
    isClassBased,
    inputKind,
    compareKind,
    initTreeArg0,
    floatCompare,
    tests,
  });

  return `${PYTHON_PREAMBLE}
_CONFIG = json.loads(${JSON.stringify(payload)})

_USER_NS: Dict[str, Any] = {
    "ListNode": ListNode,
    "TreeNode": TreeNode,
    "Node": Node,
    "build_linked_list": build_linked_list,
    "linked_list_to_list": linked_list_to_list,
    "build_tree": build_tree,
    "tree_to_list": tree_to_list,
    "build_graph": build_graph,
    "graph_to_adj_list": graph_to_adj_list,
    "List": List,
    "Optional": Optional,
    "Dict": Dict,
    "Set": Set,
    "Tuple": Tuple,
    "Any": Any,
    "Counter": Counter,
    "defaultdict": defaultdict,
    "deque": deque,
    "heapq": heapq,
    "bisect": bisect,
    "math": math,
    "itertools": itertools,
    "functools": functools,
    "collections": collections,
    "re": re,
}

_compile_error: Optional[str] = None
try:
    exec(compile(_CONFIG["userCode"], "<solution>", "exec"), _USER_NS)
except Exception as _exc:
    _compile_error = f"{type(_exc).__name__}: {_exc}"

_test_results: List[Dict[str, Any]] = []

for _tc in _CONFIG["tests"]:
    _name = _tc["name"]
    _expected = _tc["expected"]
    if _compile_error is not None:
        _test_results.append({
            "name": _name,
            "passed": False,
            "expected": _format_val(_expected),
            "actual": "",
            "error": _compile_error,
        })
        continue

    try:
        if _CONFIG["isClassBased"]:
            _cls = _USER_NS.get(_CONFIG["targetName"])
            if _cls is None:
                raise NameError(f"Class '{_CONFIG['targetName']}' is not defined")
            _ops = _tc["ops"]
            _op_args = copy.deepcopy(_tc["args"])
            _init_args = _op_args[0] if _op_args else []
            if _CONFIG["initTreeArg0"] and _init_args:
                _init_args[0] = build_tree(_init_args[0])
            _instance = _cls(*_init_args)
            _actual_list: List[Any] = [None]
            for _op_name, _args in zip(_ops[1:], _op_args[1:]):
                _method = getattr(_instance, _op_name)
                _actual_list.append(_method(*_args))
            _passed = isinstance(_actual_list, list) and len(_actual_list) == len(_expected)
            if _passed:
                _cmp = "float" if _CONFIG["floatCompare"] else "exact"
                for _a, _e in zip(_actual_list, _expected):
                    if _e is None:
                        if _a is not None:
                            _passed = False
                            break
                    elif not _values_equal(_a, _e, _cmp if isinstance(_e, float) else "exact"):
                        _passed = False
                        break
            _test_results.append({
                "name": _name,
                "passed": bool(_passed),
                "expected": _format_val(_expected),
                "actual": _format_val(_actual_list),
                "error": None,
            })
        else:
            _fn = _USER_NS.get(_CONFIG["targetName"])
            if _fn is None and "Solution" in _USER_NS:
                _sol = _USER_NS["Solution"]()
                _fn = getattr(_sol, _CONFIG["targetName"], None)
            if _fn is None:
                raise NameError(f"Function '{_CONFIG['targetName']}' is not defined")

            _args = copy.deepcopy(_tc["args"])
            _ik = _CONFIG["inputKind"]
            _ck = _CONFIG["compareKind"]

            if _ik == "tree_arg0":
                _args[0] = build_tree(_args[0])
                _actual = _fn(*_args)
            elif _ik == "lca_tree":
                _root = build_tree(_args[0])
                _p = _find_tree_node(_root, _args[1])
                _q = _find_tree_node(_root, _args[2])
                _res = _fn(_root, _p, _q)
                _actual = _res.val if hasattr(_res, "val") else _res
            elif _ik == "linked_list_array":
                _args[0] = [build_linked_list(_lst) for _lst in _args[0]]
                _actual = linked_list_to_list(_fn(*_args))
            elif _ik == "graph":
                _orig = build_graph(_args[0])
                _cloned = _fn(_orig)
                if _orig is not None and _cloned is _orig:
                    raise ValueError("Returned original node instead of a deep clone")
                _actual = graph_to_adj_list(_cloned)
            elif _ik == "in_place_arg0":
                _fn(*_args)
                _actual = _args[0]
            else:
                _actual = _fn(*_args)

            _passed = _values_equal(_actual, _expected, _ck)
            _test_results.append({
                "name": _name,
                "passed": bool(_passed),
                "expected": _format_val(_expected),
                "actual": _format_val(_actual),
                "error": None,
            })
    except Exception as _exc:
        _test_results.append({
            "name": _name,
            "passed": False,
            "expected": _format_val(_expected),
            "actual": "",
            "error": f"{type(_exc).__name__}: {_exc}",
        })

_passed_count = sum(1 for _r in _test_results if _r["passed"])
_total_count = len(_test_results)
_summary = {
    "passedAll": _total_count > 0 and _passed_count == _total_count,
    "passedCount": _passed_count,
    "totalCount": _total_count,
    "testResults": _test_results,
}
print(f"__SANDBOX_RESULT__={json.dumps(_summary)}")
`;
}
