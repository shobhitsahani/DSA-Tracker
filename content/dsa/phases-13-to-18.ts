import type { DSAPhase, DSAProblem } from "./schema";

export const dsaPhases13To18: DSAPhase[] = [
  {
    id: "phase-13",
    order: 13,
    title: "Graphs: BFS & DFS",
    subtitle: "Traverse adjacency lists and 2D grids with queues, recursion, and multi-source wavefronts.",
    summary:
      "Master graph representation, Breadth-First Search (BFS) for shortest unweighted paths, Depth-First Search (DFS) for reachability and connected components, multi-source BFS, and 4-directional matrix traversal.",
    estimatedWeeks: 2,
    visualizerId: "graph-traversal",
    lesson: {
      id: "lesson-phase-13",
      phaseId: "phase-13",
      title: "BFS, DFS, Multi-Source BFS & Grid Graphs",
      visualizerId: "graph-traversal",
      estimatedMinutes: 60,
      sections: {
        overview:
          "Graphs model pairwise relationships between entities (nodes/vertices connected by edges). Unlike trees, graphs can contain cycles, disconnected components, and multiple paths between nodes—so every traversal MUST track visited states to avoid infinite loops. Two foundational traversals power almost all unweighted graph problems: Breadth-First Search (BFS), which explores layer by layer using a FIFO queue (`collections.deque`) and guarantees the shortest path in unweighted graphs; and Depth-First Search (DFS), which plunges along a branch using recursion or an explicit stack to explore connected components, detect cycles, and flood-fill regions. Grids (`m x n` matrices) are implicit graphs where each cell `(r, c)` connects to its 4 cardinal neighbors.",
        prerequisites: [
          "Hash sets and hash maps for O(1) visited tracking and adjacency list construction",
          "Queue operations (`collections.deque.append` and `popleft`) for FIFO level-order traversal",
          "Recursion and call-stack reasoning from Trees and Backtracking",
        ],
        whenToUse: [
          "Finding the shortest path or minimum number of steps/transforms in an unweighted graph or grid (BFS)",
          "Simultaneous spreading from multiple starting points such as rotting oranges or distance to nearest 0 (Multi-source BFS)",
          "Counting connected components, flood-filling islands, or checking reachability between nodes (DFS or BFS)",
          "Exploring from matrix borders inward to separate enclosed regions from boundary-connected cells (DFS/BFS)",
        ],
        whenNotToUse: [
          "Weighted shortest paths where edges have non-uniform positive or negative costs (use Dijkstra or Bellman-Ford in Phase 18)",
          "Dynamic connectivity queries or incremental cycle detection where unioning sets is simpler (use Union-Find in Phase 14)",
          "Dependency ordering in Directed Acyclic Graphs (use Topological Sort in Phase 14)",
        ],
        coreInvariants: [
          "Mark a node visited AT ENQUEUE TIME in BFS (before pushing to `deque`), never at pop time—otherwise the same node gets queued multiple times causing O(V^2) blowup.",
          "In grid traversals, check bounds (`0 <= r < rows and 0 <= c < cols`) and visited/obstacle status before recursing or enqueuing.",
          "For multi-source BFS, seed ALL initial sources into the queue at distance 0 before starting the `while queue:` loop so all wavefronts advance in lockstep.",
          "For shortest-path BFS, every node popped at level `d` has exact minimum unweighted distance `d` from the source set.",
        ],
        visualWalkthrough:
          "Consider Multi-Source BFS on a 3x3 grid for Rotting Oranges (`2` = rotten, `1` = fresh, `0` = empty):\nInitial grid: [[2,1,1],[1,1,0],[0,1,1]]\n- Step 0 (t=0): Scan grid. Enqueue all `2`s: `queue = [(0,0)]`, `fresh = 6`.\n- Step 1 (t=1): Pop `(0,0)`. Neighbors `(0,1)` and `(1,0)` are `1` -> rot them (`grid = 2`), `fresh = 4`, enqueue `[(0,1), (1,0)]`.\n- Step 2 (t=2): Pop `(0,1)` -> rots `(0,2)` and `(1,1)`. Pop `(1,0)` -> `(1,1)` already rotten. `fresh = 2`, `queue = [(0,2), (1,1)]`.\n- Step 3 (t=3): Pop `(0,2)` -> no fresh neighbors. Pop `(1,1)` -> rots `(2,1)`. `fresh = 1`, `queue = [(2,1)]`.\n- Step 4 (t=4): Pop `(2,1)` -> rots `(2,2)`. `fresh = 0`, `queue = [(2,2)]`.\nSince `fresh == 0`, stop and return `minutes = 4`. Notice how DFS could NOT directly find the minimum time because DFS explores one path deeply without synchronizing simultaneous spread.",
        pythonTemplate: `from collections import defaultdict, deque


def build_adj_list(n: int, edges: list[list[int]]) -> dict[int, list[int]]:
    adj: dict[int, list[int]] = defaultdict(list)
    for u, v in edges:
        adj[u].append(v)
        adj[v].append(u)
    return adj


def bfs_shortest_path(adj: dict[int, list[int]], start: int, target: int) -> int:
    if start == target:
        return 0
    visited = {start}
    queue = deque([(start, 0)])
    while queue:
        node, dist = queue.popleft()
        for nei in adj[node]:
            if nei == target:
                return dist + 1
            if nei not in visited:
                visited.add(nei)
                queue.append((nei, dist + 1))
    return -1


def dfs_count_components(n: int, adj: dict[int, list[int]]) -> int:
    visited: set[int] = set()

    def dfs(node: int) -> None:
        visited.add(node)
        for nei in adj[node]:
            if nei not in visited:
                dfs(nei)

    components = 0
    for i in range(n):
        if i not in visited:
            components += 1
            dfs(i)
    return components


def grid_multisource_bfs(grid: list[list[int]]) -> list[list[int]]:
    rows, cols = len(grid), len(grid[0])
    dist = [[-1] * cols for _ in range(rows)]
    queue: deque[tuple[int, int]] = deque()

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 0:
                dist[r][c] = 0
                queue.append((r, c))

    dirs = ((1, 0), (-1, 0), (0, 1), (0, -1))
    while queue:
        r, c = queue.popleft()
        for dr, dc in dirs:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and dist[nr][nc] == -1:
                dist[nr][nc] = dist[r][c] + 1
                queue.append((nr, nc))
    return dist`,
        templateAnnotations: [
          {
            line: "visited.add(nei); queue.append((nei, dist + 1))",
            explanation:
              "Marks the neighbor visited immediately when enqueuing so no other node in the same or next layer queues it again.",
          },
          {
            line: "for i in range(n): if i not in visited: components += 1; dfs(i)",
            explanation:
              "Outer loop ensures disconnected components are all discovered rather than stopping after node 0's component.",
          },
          {
            line: "if grid[r][c] == 0: dist[r][c] = 0; queue.append((r, c))",
            explanation:
              "Multi-source seeding initializes all distance-0 sources together before BFS begins expanding.",
          },
          {
            line: "dirs = ((1, 0), (-1, 0), (0, 1), (0, -1))",
            explanation:
              "4-directional cardinal offsets for implicit grid graphs; use 8 offsets only when diagonal movement is allowed.",
          },
        ],
        complexityAnalysis: {
          time: "O(V + E) for adjacency-list graphs; O(m * n) for m x n grids",
          space: "O(V + E) for adjacency list + O(V) queue/visited; O(m * n) for grid visited/queue",
          explanation:
            "Every vertex and edge (or grid cell and its 4 neighbors) is inspected at most once because visited tracking prevents revisiting.",
        },
        variants: [
          {
            name: "Single-Source Shortest Path BFS",
            description:
              "Finds minimum hops from one start node to a target using level-by-level queue expansion.",
            exampleProblemId: 130,
          },
          {
            name: "Multi-Source Grid BFS",
            description:
              "Seeds all starting cells simultaneously at distance 0 to compute minimum time or distance across a matrix.",
            exampleProblemId: 125,
          },
          {
            name: "Flood-Fill Grid DFS",
            description:
              "Explores contiguous 4-directional regions to count islands or compute maximum area.",
            exampleProblemId: 122,
          },
          {
            name: "Reverse Border-Rooted Traversal",
            description:
              "Starts DFS/BFS from boundary cells inward instead of testing every interior cell independently.",
            exampleProblemId: 127,
          },
        ],
        edgeCases: [
          "Empty graph (`n == 0` or `edges == []`) or empty grid (`not grid or not grid[0]`)",
          "Disconnected graphs where target is unreachable from source (must return -1 or False)",
          "Self-loops and parallel edges in adjacency lists",
          "Python recursion limit (`sys.getrecursionlimit()` is 1000 by default) on large 500x500 grids—prefer iterative BFS/DFS or `sys.setrecursionlimit` when needed",
        ],
        commonMistakes: [
          {
            mistake: "Marking `visited.add(node)` after `queue.popleft()` instead of before `queue.append()`.",
            fix: "Always add to `visited` (or mutate grid cell) at enqueue time to prevent duplicate queue entries and TLE.",
          },
          {
            mistake: "Running BFS/DFS only from node 0 when the graph may be disconnected.",
            fix: "Iterate over all vertices `0..n-1` (or all grid cells) and launch traversal from each unvisited node.",
          },
          {
            mistake: "Using DFS to find the shortest path in an unweighted graph or grid.",
            fix: "DFS finds *a* path, not the shortest path. Use BFS whenever minimum steps/distance is required.",
          },
        ],
        interviewTips: [
          "Clarify immediately whether the graph is directed or undirected, weighted or unweighted, and whether input is an edge list, adjacency list, or grid.",
          "State upfront why you chose BFS (shortest path / simultaneous spread) vs. DFS (component counting / full reachability / lower code overhead).",
          "Self-assessment Q: Why does Word Ladder (`O(N * L^2)`) use wildcard pattern buckets (`h*t -> [hot, hit]`) instead of comparing all `N^2` word pairs? Answer: Comparing pairs is `O(N^2 * L)`, whereas pattern bucketing builds neighbors in `O(N * L^2)`.",
          "Completion checklist: [x] Build adjacency list cleanly [x] Mark visited on enqueue in BFS [x] Handle multi-source seeding [x] Avoid recursion-depth overflow on large grids.",
        ],
        practiceBridge:
          "Start with basic reachability (121) and flood-fill DFS (122, 123), move to graph cloning with hash maps (124), master multi-source BFS (125, 126, 129), practice reverse border traversal (127, 128), and finish with implicit state-space BFS in Word Ladder (130).",
        summaryTakeaways: [
          "BFS uses a `deque`, marks visited on enqueue, and guarantees shortest unweighted paths.",
          "DFS uses recursion or a stack and excels at connected components, flood fill, and border reachability.",
          "Multi-source BFS seeds all sources at `dist = 0` before looping.",
          "Grids are implicit graphs with `V = m * n` and `E <= 4 * m * n`.",
        ],
      },
    },
    topics: [
      {
        id: "phase-13-bfs-dfs",
        phaseId: "phase-13",
        title: "Graph Representations, BFS & DFS",
        summary: "Adjacency lists, visited sets, FIFO BFS shortest paths, and recursive/iterative DFS.",
        order: 1,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-13-sub-1",
            title: "Adjacency Lists & Visited Tracking",
            order: 1,
            summary: "Convert edge lists to `defaultdict(list)` and avoid revisiting nodes.",
          },
          {
            id: "phase-13-sub-2",
            title: "Breadth-First Search (BFS) & Shortest Unweighted Path",
            order: 2,
            summary: "Level-order expansion with `collections.deque` and enqueue-time visited marking.",
          },
          {
            id: "phase-13-sub-3",
            title: "Depth-First Search (DFS) & Connected Components",
            order: 3,
            summary: "Recursive and iterative stack DFS for component counting and graph cloning.",
          },
        ],
        resources: [
          {
            id: "res-p13-py-deque",
            title: "Python Docs: collections.deque",
            url: "https://docs.python.org/3/library/collections.html#collections.deque",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p13-cp-bfs",
            title: "CP-Algorithms: Breadth-First Search",
            url: "https://cp-algorithms.com/graph/breadth-first-search.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p13-cp-dfs",
            title: "CP-Algorithms: Depth-First Search",
            url: "https://cp-algorithms.com/graph/depth-first-search.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
        ],
      },
      {
        id: "phase-13-grid-multisource",
        phaseId: "phase-13",
        title: "Grid Graphs & Multi-Source BFS",
        summary: "4-directional matrix traversal, flood fill, reverse border DFS, and multi-source wavefronts.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-13-sub-4",
            title: "Implicit Grid Flood-Fill",
            order: 1,
            summary: "Traverse 2D matrices with bounds checks and in-place or set-based visited markers.",
          },
          {
            id: "phase-13-sub-5",
            title: "Multi-Source BFS Wavefronts",
            order: 2,
            summary: "Seed all starting cells simultaneously for minimum distance/time propagation.",
          },
          {
            id: "phase-13-sub-6",
            title: "Reverse Border Traversal",
            order: 3,
            summary: "Start from grid edges inward to avoid redundant interior searches.",
          },
        ],
        resources: [
          {
            id: "res-p13-gfg-bfs",
            title: "GeeksforGeeks: Breadth First Search for a Graph",
            url: "https://www.geeksforgeeks.org/dsa/breadth-first-search-or-bfs-for-a-graph/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p13-gfg-dfs",
            title: "GeeksforGeeks: Depth First Search for a Graph",
            url: "https://www.geeksforgeeks.org/dsa/depth-first-search-or-dfs-for-a-graph/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p13-mit-lec9",
            title: "MIT 6.006 Lecture 9: Breadth-First Search",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec9/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
    ],
    problemIds: [121, 122, 123, 124, 125, 126, 127, 128, 129, 130],
    resources: [
      {
        id: "res-p13-gfg-graph",
        title: "GeeksforGeeks: Graph Data Structure and Algorithms",
        url: "https://www.geeksforgeeks.org/dsa/graph-data-structure-and-algorithms/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "res-p13-mit-lec10",
        title: "MIT 6.006 Lecture 10: Depth-First Search",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec10/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "phase-14",
    order: 14,
    title: "Topological Sort & Union-Find",
    subtitle: "Order DAG dependencies with Kahn's or 3-color DFS, and merge dynamic components with DSU.",
    summary:
      "Learn Directed Acyclic Graph (DAG) ordering via Kahn's indegree BFS and 3-state DFS cycle detection, plus Disjoint Set Union (Union-Find) with path compression and union by rank.",
    estimatedWeeks: 2,
    visualizerId: "union-find-topo",
    lesson: {
      id: "lesson-phase-14",
      phaseId: "phase-14",
      title: "Kahn's Algorithm, 3-Color DFS & Disjoint Set Union",
      visualizerId: "union-find-topo",
      estimatedMinutes: 65,
      sections: {
        overview:
          "Two specialized graph tools solve dependency ordering and dynamic connectivity in near-linear time. First, Topological Sort orders the vertices of a Directed Acyclic Graph (DAG) so that for every directed edge `u -> v`, `u` appears before `v`. Kahn's algorithm computes this iteratively by peeling nodes with `indegree == 0` using a queue; if fewer than `V` nodes are processed, a cycle exists. Alternatively, 3-color DFS (0=unvisited, 1=visiting/on-stack, 2=visited) detects back-edges to active ancestors and records post-order nodes in reverse. Second, Disjoint Set Union (DSU / Union-Find) maintains dynamic connected components under `find(x)` and `union(x, y)` in `O(alpha(n))` amortized time per operation using path compression and union by rank/size.",
        prerequisites: [
          "Directed vs. undirected graphs and adjacency list construction from Phase 13",
          "BFS queue (`collections.deque`) and recursive DFS state tracking",
          "Basic tree parent-pointer representation in an array",
        ],
        whenToUse: [
          "Scheduling tasks/courses with prerequisites or deriving character order from sorted words (Kahn's / DFS Topo Sort)",
          "Detecting cycles in a directed graph (Kahn's processed count < V, or 3-color DFS seeing state 1)",
          "Repeatedly merging equivalence classes, counting dynamic connected components, or finding redundant edges in undirected graphs (DSU)",
          "Checking whether an undirected graph is a valid tree (`len(edges) == n - 1` and 1 connected component via DSU)",
        ],
        whenNotToUse: [
          "Finding shortest paths in weighted or unweighted graphs (use BFS or Dijkstra)",
          "Directed cycle detection using DSU—DSU only models undirected equivalence relations and cannot detect directed cycles",
          "When edges are deleted dynamically (standard DSU only supports unions, not splits)",
        ],
        coreInvariants: [
          "Kahn's invariant: a node enters the queue if and only if all its prerequisites have already been popped (`indegree[v] == 0`).",
          "3-color DFS invariant: encountering a neighbor in state `1` (currently on the recursion stack) proves a directed cycle; state `2` means all descendants are safe/finished.",
          "DSU invariant: `parent[x]` points toward the component root; path compression flattens `parent[x] = find(parent[x])`, and union by rank attaches the shallower tree under the deeper root.",
          "In DSU, `union(x, y)` returns `False` if `find(x) == find(y)`—meaning `x` and `y` are already connected and adding edge `(x, y)` creates a cycle.",
        ],
        visualWalkthrough:
          "Trace Kahn's Algorithm on `numCourses = 4`, `prerequisites = [[1,0],[2,0],[3,1],[3,2]]` (edges `0->1, 0->2, 1->3, 2->3`):\n- Indegrees: `0:0, 1:1, 2:1, 3:2`. Queue starts with `[0]`.\n- Pop `0`: `order = [0]`. Decrement `1` (indegree->0, enqueue) and `2` (indegree->0, enqueue). `queue = [1, 2]`.\n- Pop `1`: `order = [0, 1]`. Decrement `3` (indegree->1).\n- Pop `2`: `order = [0, 1, 2]`. Decrement `3` (indegree->0, enqueue). `queue = [3]`.\n- Pop `3`: `order = [0, 1, 2, 3]`. `len(order) == 4 == numCourses`, valid topological order!\nNow trace DSU on `n = 4`, edges `(0,1), (1,2), (0,2)`:\n- Init `parent = [0,1,2,3]`, `rank = [0,0,0,0]`, `components = 4`.\n- `union(0,1)`: roots 0,1 differ -> `parent[1]=0, rank[0]=1`, `components = 3`.\n- `union(1,2)`: `find(1)=0, find(2)=2` -> `parent[2]=0`, `components = 2`.\n- `union(0,2)`: `find(0)=0 == find(2)=0` -> cycle detected (`Redundant Connection`)!",
        pythonTemplate: `from collections import deque


def kahn_topological_sort(n: int, edges: list[tuple[int, int]]) -> list[int]:
    adj: list[list[int]] = [[] for _ in range(n)]
    indegree = [0] * n
    for u, v in edges:
        adj[u].append(v)
        indegree[v] += 1

    queue = deque(i for i in range(n) if indegree[i] == 0)
    order: list[int] = []
    while queue:
        u = queue.popleft()
        order.append(u)
        for v in adj[u]:
            indegree[v] -= 1
            if indegree[v] == 0:
                queue.append(v)
    return order if len(order) == n else []


def dfs_topological_sort(n: int, edges: list[tuple[int, int]]) -> list[int]:
    adj: list[list[int]] = [[] for _ in range(n)]
    for u, v in edges:
        adj[u].append(v)

    state = [0] * n  # 0 = unvisited, 1 = visiting, 2 = visited
    post_order: list[int] = []

    def dfs(u: int) -> bool:
        state[u] = 1
        for v in adj[u]:
            if state[v] == 1 or (state[v] == 0 and not dfs(v)):
                return False
        state[u] = 2
        post_order.append(u)
        return True

    for i in range(n):
        if state[i] == 0 and not dfs(i):
            return []
    return post_order[::-1]


class UnionFind:
    def __init__(self, n: int) -> None:
        self.parent = list(range(n))
        self.rank = [0] * n
        self.components = n

    def find(self, x: int) -> int:
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, x: int, y: int) -> bool:
        rx, ry = self.find(x), self.find(y)
        if rx == ry:
            return False
        if self.rank[rx] < self.rank[ry]:
            rx, ry = ry, rx
        self.parent[ry] = rx
        if self.rank[rx] == self.rank[ry]:
            self.rank[rx] += 1
        self.components -= 1
        return True`,
        templateAnnotations: [
          {
            line: "queue = deque(i for i in range(n) if indegree[i] == 0)",
            explanation:
              "Seeds Kahn's BFS with all source vertices that have zero unmet prerequisites.",
          },
          {
            line: "return order if len(order) == n else []",
            explanation:
              "If fewer than n nodes reached indegree 0, the remaining nodes are trapped in or downstream of a cycle.",
          },
          {
            line: "if state[v] == 1 or (state[v] == 0 and not dfs(v)): return False",
            explanation:
              "Distinguishes an active ancestor (state 1 -> cycle) from an already-completed subgraph (state 2 -> safe).",
          },
          {
            line: "self.parent[x] = self.find(self.parent[x])",
            explanation:
              "Path compression rewires every visited node directly to the component root, giving O(alpha(n)) amortized find.",
          },
        ],
        complexityAnalysis: {
          time: "O(V + E) for Kahn's & DFS Topo Sort; O(V + E * alpha(V)) for DSU",
          space: "O(V + E) for Topo Sort adjacency & indegree; O(V) for DSU parent & rank arrays",
          explanation:
            "Kahn's and 3-color DFS touch each vertex and edge once. DSU with path compression and union by rank achieves inverse-Ackermann amortized cost (alpha(n) <= 4 for all practical n).",
        },
        variants: [
          {
            name: "Kahn's Indegree BFS",
            description:
              "Iterative topological sort that naturally detects cycles and supports lexicographical ordering with a min-heap.",
            exampleProblemId: 132,
          },
          {
            name: "3-Color DFS Cycle & Safe-State Detection",
            description:
              "Marks nodes unvisited/visiting/visited to detect directed cycles or identify eventual safe states.",
            exampleProblemId: 140,
          },
          {
            name: "Topological Leaf Peeling",
            description:
              "Repeatedly removes degree-1 leaves in an undirected tree to find Minimum Height Trees (centroids).",
            exampleProblemId: 138,
          },
          {
            name: "DSU Equivalence Grouping",
            description:
              "Unions indices or entities sharing a key (e.g., emails in Accounts Merge) then groups by root.",
            exampleProblemId: 137,
          },
        ],
        edgeCases: [
          "Disconnected DAGs where multiple nodes have `indegree == 0` initially",
          "Duplicate edges in prerequisite or word-comparison lists (deduplicate edges or count carefully)",
          "Alien Dictionary prefix trap: `['abc', 'ab']` is invalid because a longer word precedes its own prefix",
          "Graph Valid Tree: must check BOTH `len(edges) == n - 1` AND single connected component (`components == 1`)",
        ],
        commonMistakes: [
          {
            mistake: "Using a boolean `visited` set instead of 3 states in directed DFS cycle detection.",
            fix: "A node visited in a *previous* DFS branch is not a cycle; only an edge to a *currently active* ancestor (state 1) is a cycle.",
          },
          {
            mistake: "Reversing edge direction in prerequisites (`[course, prereq]` means `prereq -> course`).",
            fix: "Always verify whether `[a, b]` means `a -> b` or `b -> a` before incrementing `indegree`.",
          },
          {
            mistake: "Implementing `UnionFind` without path compression or union by rank/size.",
            fix: "Both optimizations together guarantee `O(alpha(n))` amortized time instead of `O(n)` worst-case chain traversal.",
          },
        ],
        interviewTips: [
          "When asked for any topological order, mention both Kahn's (iterative, easy cycle check via count) and DFS (natural for post-order dependencies), and pick Kahn's unless recursion is cleaner.",
          "For undirected connectivity/cycle problems, DSU uses `O(V)` space vs `O(V + E)` for building an adjacency list.",
          "Self-assessment Q: Why can't DSU detect cycles in a directed graph? Answer: DSU treats `u -> v` and `v -> u` identically as undirected equivalence; two edges `0->1` and `0->2` with `1->2` form a DAG, not a directed cycle, yet DSU would report a cycle.",
          "Completion checklist: [x] Implement Kahn's from scratch [x] Implement 3-color DFS [x] Implement DSU with path compression + union by rank [x] Know `graphlib.TopologicalSorter` in Python stdlib.",
        ],
        practiceBridge:
          "Start with Course Schedule I & II (131, 132) for Kahn's and 3-color DFS, drill DSU on Connected Components (133), Valid Tree (134), Provinces (135), and Redundant Connection (136), apply DSU to string grouping in Accounts Merge (137), and tackle advanced topo variants in MHT (138), Alien Dictionary (139), and Eventual Safe States (140).",
        summaryTakeaways: [
          "Kahn's algorithm peels `indegree == 0` nodes; `len(order) < V` proves a cycle.",
          "3-color DFS uses states `0/1/2`; seeing state `1` proves a directed cycle.",
          "DSU with path compression + union by rank runs in `O(alpha(n))` amortized time per operation.",
          "Use DSU for undirected connectivity/redundancy, and Topological Sort for directed dependencies.",
        ],
      },
    },
    topics: [
      {
        id: "phase-14-topo-sort",
        phaseId: "phase-14",
        title: "Topological Sort (Kahn's & 3-Color DFS)",
        summary: "DAG dependency ordering, indegree queues, and directed cycle detection.",
        order: 1,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-14-sub-1",
            title: "Kahn's Algorithm (Indegree BFS)",
            order: 1,
            summary: "Iterative peeling of zero-indegree vertices and cycle detection via processed count.",
          },
          {
            id: "phase-14-sub-2",
            title: "3-Color DFS Topological Ordering",
            order: 2,
            summary: "Track unvisited/visiting/visited states to detect back-edges and reverse post-order.",
          },
        ],
        resources: [
          {
            id: "res-p14-py-graphlib",
            title: "Python Docs: graphlib.TopologicalSorter",
            url: "https://docs.python.org/3/library/graphlib.html#graphlib.TopologicalSorter",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p14-cp-topo",
            title: "CP-Algorithms: Topological Sort",
            url: "https://cp-algorithms.com/graph/topological-sort.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p14-gfg-topo",
            title: "GeeksforGeeks: Topological Sorting",
            url: "https://www.geeksforgeeks.org/dsa/topological-sorting/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
      },
      {
        id: "phase-14-union-find",
        phaseId: "phase-14",
        title: "Disjoint Set Union (Union-Find)",
        summary: "Path compression, union by rank/size, cycle detection, and equivalence merging.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-14-sub-3",
            title: "Path Compression & Union by Rank",
            order: 1,
            summary: "Achieve O(alpha(n)) amortized find and union operations.",
          },
          {
            id: "phase-14-sub-4",
            title: "Dynamic Connectivity & Redundant Edges",
            order: 2,
            summary: "Detect cycles in undirected graphs and merge entity groups.",
          },
        ],
        resources: [
          {
            id: "res-p14-cp-dsu",
            title: "CP-Algorithms: Disjoint Set Union",
            url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p14-gfg-dsu",
            title: "GeeksforGeeks: Introduction to Disjoint Set Data Structure",
            url: "https://www.geeksforgeeks.org/dsa/introduction-to-disjoint-set-data-structure-or-union-find-algorithm/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p14-nc-adv",
            title: "NeetCode: Advanced Algorithms",
            url: "https://neetcode.io/courses/advanced-algorithms/0",
            kind: "neetcode",
            source: "NeetCode",
          },
        ],
      },
    ],
    problemIds: [131, 132, 133, 134, 135, 136, 137, 138, 139, 140],
    resources: [
      {
        id: "res-p14-cp-topo-main",
        title: "CP-Algorithms: Topological Sort",
        url: "https://cp-algorithms.com/graph/topological-sort.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "res-p14-cp-dsu-main",
        title: "CP-Algorithms: Disjoint Set Union",
        url: "https://cp-algorithms.com/data_structures/disjoint_set_union.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
    ],
  },
  {
    id: "phase-15",
    order: 15,
    title: "Greedy Algorithms",
    subtitle: "Prove local choices lead to global optima via the greedy choice property and exchange arguments.",
    summary:
      "Learn when locally optimal choices yield globally optimal solutions, how to justify them with exchange-argument proof intuition, and how to spot counterexamples where greedy fails and DP is required.",
    estimatedWeeks: 1,
    visualizerId: "greedy",
    lesson: {
      id: "lesson-phase-15",
      phaseId: "phase-15",
      title: "Greedy Choice Property, Exchange Proofs & When Greedy Fails",
      visualizerId: "greedy",
      estimatedMinutes: 55,
      sections: {
        overview:
          "A greedy algorithm builds a solution step by step, always picking the locally best option according to some rule without ever backtracking. For greedy to be correct, the problem must satisfy two properties: (1) Optimal Substructure (an optimal solution contains optimal solutions to subproblems) and (2) the Greedy Choice Property (a locally optimal choice can be extended to a globally optimal solution). To verify a greedy rule before coding, use an Exchange Argument: suppose an optimal solution `O` differs from your greedy choice `G`; show you can swap `G` into `O` without making the objective worse. Equally critical is knowing when greedy FAILS: e.g., Coin Change with coins `[1, 3, 4]` and `amount = 6` (greedy picks `4+1+1 = 3` coins, optimal DP picks `3+3 = 2` coins), or 0/1 Knapsack where indivisible items break value-per-weight ordering.",
        prerequisites: [
          "Custom sorting with `key=` in Python (`O(n log n)` Timsort)",
          "Min-heaps (`heapq`) and frequency counters (`collections.Counter`)",
          "Interval scheduling and two-pointer intuition from earlier phases",
        ],
        whenToUse: [
          "Interval selection/scheduling where sorting by earliest end time maximizes remaining capacity",
          "Reachability or jump problems where tracking the furthest reachable index suffices (`Jump Game`)",
          "Resetting a running deficit when total supply >= total demand guarantees a valid start (`Gas Station`)",
          "Two-pass directional constraints (left-to-right then right-to-left) as in `Candy`",
        ],
        whenNotToUse: [
          "Choices have interacting future constraints or arbitrary weights where a local optimum blocks a better combination (e.g., `Coin Change` `[1,3,4]` target `6`, `House Robber`, `0/1 Knapsack` -> use DP)",
          "Graphs with negative edge weights where greedy Dijkstra locks in suboptimal distances (use Bellman-Ford)",
          "When you cannot construct a counterexample-free exchange argument after 2-3 minutes of testing",
        ],
        coreInvariants: [
          "Greedy Choice Property: there exists at least one global optimal solution that begins with the greedy choice.",
          "Exchange Argument: replacing the first differing choice in any optimal solution `O` with the greedy choice `G` preserves feasibility and never worsens the objective.",
          "Monotonic Reach Invariant (Jump Game): `furthest >= i` means every index `0..i` is reachable; updating `furthest = max(furthest, i + nums[i])` maintains the exact reachable frontier.",
          "Surplus Reset Invariant (Gas Station): if `sum(gas) >= sum(cost)`, a valid start exists, and if starting at `s` fails at `k`, no index in `[s..k]` can be a valid start, so resetting `start = k + 1` is safe.",
        ],
        visualWalkthrough:
          "1) Proof intuition via Exchange Argument on `Maximum Length of Pair Chain` (`pairs = [[1,2], [2,3], [3,4]]`):\nSort by end time `b`. Greedy picks `[1,2]` (earliest end = 2). Suppose optimal `O` starts with `[p_a, p_b]` where `p_b >= 2`. Replacing `[p_a, p_b]` with `[1,2]` still leaves `2 <= next_start` because `2 <= p_b < next_start`, so chain length never decreases!\n2) When Greedy Fails (`Coin Change` with `coins = [1, 3, 4], amount = 6`):\nGreedy picks largest coin `<= 6`: picks `4` (rem `2`), then `1`, `1` -> 3 coins. Optimal is `3 + 3` -> 2 coins. Because coins are not canonical multiples, the greedy choice `4` cannot be exchanged into `[3, 3]`, proving DP is required.\n3) `Gas Station` trace: `gas = [1,2,3,4,5], cost = [3,4,5,1,2]` -> diffs `[-2,-2,-2,+3,+3]`. Total `= 0 >= 0`. Tank drops below 0 at indices 0, 1, 2 (reset `start = 3`). From `start = 3`: `+3`, then `+3` -> finishes with `start = 3`.",
        pythonTemplate: `def can_jump(nums: list[int]) -> bool:
    furthest = 0
    for i, jump in enumerate(nums):
        if i > furthest:
            return False
        furthest = max(furthest, i + jump)
    return True


def jump_min_steps(nums: list[int]) -> int:
    jumps = 0
    current_end = 0
    furthest = 0
    for i in range(len(nums) - 1):
        furthest = max(furthest, i + nums[i])
        if i == current_end:
            jumps += 1
            current_end = furthest
    return jumps


def max_pair_chain(pairs: list[list[int]]) -> int:
    pairs.sort(key=lambda p: p[1])
    count = 0
    prev_end = float("-inf")
    for start, end in pairs:
        if start > prev_end:
            count += 1
            prev_end = end
    return count`,
        templateAnnotations: [
          {
            line: "if i > furthest: return False",
            explanation:
              "Detects an unreachable gap immediately before updating the reachable frontier.",
          },
          {
            line: "if i == current_end: jumps += 1; current_end = furthest",
            explanation:
              "Treats each jump range `[l, r]` as an implicit BFS level; when `i` hits the level boundary, we commit one jump to the furthest discovered reach.",
          },
          {
            line: "pairs.sort(key=lambda p: p[1])",
            explanation:
              "Sorting by earliest end time maximizes remaining room for future non-overlapping pairs (exchange argument).",
          },
        ],
        complexityAnalysis: {
          time: "O(n) for linear greedy scans; O(n log n) when sorting or heap is required",
          space: "O(1) for index/counter scans; O(n) for Timsort or auxiliary arrays/heaps",
          explanation:
            "Greedy algorithms avoid exploring exponential or quadratic state spaces by committing to one choice per step.",
        },
        variants: [
          {
            name: "Interval / End-Time Greedy",
            description:
              "Sort by end coordinate and greedily pick non-overlapping intervals.",
            exampleProblemId: 149,
          },
          {
            name: "Implicit BFS Window Greedy",
            description:
              "Track current level boundary and furthest next reach in O(1) space.",
            exampleProblemId: 144,
          },
          {
            name: "Deficit Reset / Circular Greedy",
            description:
              "Verify global feasibility via total sum, then reset start whenever running tank drops below zero.",
            exampleProblemId: 145,
          },
          {
            name: "Two-Pass Neighbor Constraint",
            description:
              "Satisfy left-neighbor constraints in a forward pass and right-neighbor constraints in a backward pass.",
            exampleProblemId: 148,
          },
        ],
        edgeCases: [
          "Single-element arrays (`[0]` in Jump Game requires 0 jumps, already at destination)",
          "Negative or zero values causing tank/reach to stall",
          "Ties in sorting keys (e.g., `Queue Reconstruction by Height` must sort height descending, then `k` ascending)",
          "Non-contiguous group constraints (`Hand of Straights`: `len(hand) % groupSize != 0` fails fast)",
        ],
        commonMistakes: [
          {
            mistake: "Sorting intervals by start time or duration instead of end time for maximum disjoint intervals.",
            fix: "Counterexample: `[1, 10], [2, 3], [4, 5]`—sorting by start picks `[1, 10]` (count 1) instead of `[2, 3], [4, 5]` (count 2). Always sort by end time.",
          },
          {
            mistake: "Assuming greedy works without testing small counterexamples.",
            fix: "Test a 3-4 element adversarial case (like `[1, 3, 4]` for Coin Change) before committing to greedy.",
          },
          {
            mistake: "Iterating `range(len(nums))` instead of `range(len(nums) - 1)` in Jump Game II.",
            fix: "Once you reach `len(nums) - 1`, you don't need another jump; stopping at `n - 2` prevents an extra off-by-one jump.",
          },
        ],
        interviewTips: [
          "Always state your greedy invariant and give a 2-sentence exchange argument: 'If an optimal solution didn't pick X, swapping X in keeps it valid and at least as good.'",
          "Explicitly mention when greedy would fail (e.g., if weights or arbitrary coin denominations were introduced, we'd switch to DP).",
          "Self-assessment Q: In `Gas Station`, why don't we need to test indices between `start` and `k` after failing at `k`? Answer: Every prefix from `start` to `m < k` had non-negative tank, so starting at `m` has `0 <= tank_from_start`, meaning it would arrive at `k` with even less gas and still fail.",
          "Completion checklist: [x] State greedy choice + exchange proof [x] Test counterexample to ensure DP isn't needed [x] Handle n=1 edge cases.",
        ],
        practiceBridge:
          "Warm up with simple greedy simulation (141, 142), master reachability windows (143, 144) and circular/partition invariants (145, 146), practice heap/sorted-key grouping (147), two-pass greedy (148), and sorting-based greedy proofs (149, 150).",
        summaryTakeaways: [
          "Greedy requires Optimal Substructure + Greedy Choice Property.",
          "Use an Exchange Argument to prove a greedy rule is safe; test small counterexamples to catch when DP is needed.",
          "Interval maximization sorts by earliest end time; Jump Game II tracks BFS-like `[current_end, furthest]` windows.",
          "Two-pass greedy resolves bidirectional neighbor constraints in `O(n)`.",
        ],
      },
    },
    topics: [
      {
        id: "phase-15-greedy-proofs",
        phaseId: "phase-15",
        title: "Greedy Choice Property & Proof Intuition",
        summary: "Exchange arguments, sorting-based greedy, and recognizing when greedy fails.",
        order: 1,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "phase-15-sub-1",
            title: "Greedy Choice Property & Exchange Arguments",
            order: 1,
            summary: "Justify why committing to a local optimum never sacrifices global optimality.",
          },
          {
            id: "phase-15-sub-2",
            title: "When Greedy Fails (Counterexamples vs. DP)",
            order: 2,
            summary: "Identify non-canonical coins, 0/1 knapsack, and interdependent choices.",
          },
        ],
        resources: [
          {
            id: "res-p15-gfg-greedy",
            title: "GeeksforGeeks: Greedy Algorithms",
            url: "https://www.geeksforgeeks.org/dsa/greedy-algorithms/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p15-mit-lec12",
            title: "MIT 6.046J Lecture 12: Greedy Algorithms",
            url: "https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-12-notes/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "phase-15-greedy-patterns",
        phaseId: "phase-15",
        title: "Core Greedy Patterns",
        summary: "Reachability windows, circular surplus resets, two-pass scans, and heap-assisted grouping.",
        order: 2,
        estimatedMinutes: 75,
        subtopics: [
          {
            id: "phase-15-sub-3",
            title: "Reachability & Partition Windows",
            order: 1,
            summary: "Track furthest reachable index or last character occurrence in O(n).",
          },
          {
            id: "phase-15-sub-4",
            title: "Sorting + Heaps & Two-Pass Greedy",
            order: 2,
            summary: "Combine Timsort or heapq with greedy selection for intervals, straights, and candy.",
          },
        ],
        resources: [
          {
            id: "res-p15-py-sort",
            title: "Python Docs: Sorting HOW TO",
            url: "https://docs.python.org/3/howto/sorting.html",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p15-py-heapq",
            title: "Python Docs: heapq",
            url: "https://docs.python.org/3/library/heapq.html",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
        ],
      },
    ],
    problemIds: [141, 142, 143, 144, 145, 146, 147, 148, 149, 150],
    resources: [
      {
        id: "res-p15-gfg-main",
        title: "GeeksforGeeks: Greedy Algorithms",
        url: "https://www.geeksforgeeks.org/dsa/greedy-algorithms/",
        kind: "gfg",
        source: "GeeksforGeeks",
      },
      {
        id: "res-p15-mit-main",
        title: "MIT 6.046J Lecture 12: Greedy Algorithms",
        url: "https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-12-notes/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "phase-16",
    order: 16,
    title: "Dynamic Programming: 1D",
    subtitle: "Solve overlapping subproblems with both top-down memoization and bottom-up tabulation.",
    summary:
      "Master the 4-step DP framework—state definition, recurrence relation, base cases, and transition order—explicitly comparing Top-Down Memoization (`@cache` / dict) and Bottom-Up Tabulation with O(1) rolling-variable optimization.",
    estimatedWeeks: 2,
    visualizerId: "dp-1d",
    lesson: {
      id: "lesson-phase-16",
      phaseId: "phase-16",
      title: "1D Dynamic Programming: Memoization & Tabulation",
      visualizerId: "dp-1d",
      estimatedMinutes: 65,
      sections: {
        overview:
          "Dynamic Programming (DP) solves optimization and counting problems that exhibit two traits: Optimal Substructure (an optimal answer is built from optimal answers to smaller subproblems) and Overlapping Subproblems (the same subproblem is solved repeatedly). Every 1D DP problem can be implemented in two equivalent ways: (1) Top-Down Memoization, which writes the natural recursive relation and caches results in a hash map or `@functools.cache` so each state is computed once; and (2) Bottom-Up Tabulation, which fills a `dp` array iteratively from base cases upward in topological order of dependencies, often allowing `O(1)` space compression when `dp[i]` only depends on the last 1-2 states.",
        prerequisites: [
          "Recursion and backtracking decision trees from Phase 12",
          "Hash maps and `@functools.cache` / `@functools.lru_cache` in Python",
          "Kadane's pattern and prefix sums from Phase 4",
        ],
        whenToUse: [
          "Counting ways, finding min/max cost, or checking feasibility over a sequence, stair, or amount",
          "Greedy fails because local choices affect future options (e.g., `House Robber`, `Coin Change`)",
          "Naive recursion has exponential branching (`2^n`) due to repeated `(index)` or `(remaining_amount)` states",
        ],
        whenNotToUse: [
          "You need to enumerate *all* actual combinations/permutations rather than count or optimize (use Backtracking)",
          "Subproblems never overlap (use Divide & Conquer)",
          "A provable greedy exchange argument holds in `O(n)` or `O(n log n)` (use Greedy)",
        ],
        coreInvariants: [
          "State Definition Invariant: clearly state what `dp[i]` represents (e.g., 'max loot from `nums[0..i]`' or 'min coins to make amount `i`').",
          "Memoization Invariant: `dfs(i)` is a pure function of its arguments; caching `memo[i]` guarantees each state executes at most once.",
          "Tabulation Order Invariant: when computing `dp[i]`, all states it reads (`dp[i-1]`, `dp[i-2]`, `dp[i-coin]`) must already be finalized.",
          "Space-Compression Invariant: if `dp[i]` only depends on `dp[i-1]` and `dp[i-2]`, two rolling variables `(prev2, prev1)` replace the entire `O(n)` array.",
        ],
        visualWalkthrough:
          "Trace `House Robber` on `nums = [2, 7, 9, 3, 1]` using BOTH approaches:\n1) Top-Down Memoization (`solve(i)` = max loot from `0..i`):\n- `solve(4)` needs `max(solve(3), nums[4] + solve(2))`.\n- `solve(3)` needs `max(solve(2), nums[3] + solve(1))`.\n- Notice `solve(2)` is needed by BOTH `solve(4)` and `solve(3)`! Memoization computes `solve(0)=2, solve(1)=7, solve(2)=11, solve(3)=11, solve(4)=12` once each.\n2) Bottom-Up Tabulation + O(1) Rolling Variables:\n- Init `prev2 = 0, prev1 = 0`.\n- `x=2`: `curr = max(0, 0+2) = 2` -> `(prev2, prev1) = (0, 2)`.\n- `x=7`: `curr = max(2, 0+7) = 7` -> `(prev2, prev1) = (2, 7)`.\n- `x=9`: `curr = max(7, 2+9) = 11` -> `(prev2, prev1) = (7, 11)`.\n- `x=3`: `curr = max(11, 7+3) = 11` -> `(prev2, prev1) = (11, 11)`.\n- `x=1`: `curr = max(11, 11+1) = 12` -> return `12`.",
        pythonTemplate: `from functools import cache


# 1. Top-Down Memoization (House Robber)
def rob_memo(nums: list[int]) -> int:
    @cache
    def dp(i: int) -> int:
        if i < 0:
            return 0
        return max(dp(i - 1), nums[i] + dp(i - 2))

    return dp(len(nums) - 1)


# 2. Bottom-Up Tabulation + O(1) Space (House Robber)
def rob_tabulation(nums: list[int]) -> int:
    prev2, prev1 = 0, 0
    for x in nums:
        prev2, prev1 = prev1, max(prev1, prev2 + x)
    return prev1


# 3. Unbounded 1D Tabulation (Coin Change)
def coin_change(coins: list[int], amount: int) -> int:
    inf = amount + 1
    dp = [inf] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if a >= c:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return -1 if dp[amount] == inf else dp[amount]`,
        templateAnnotations: [
          {
            line: "@cache",
            explanation:
              "Memoizes `dp(i)` by argument tuple so each index `0..n-1` is computed once in O(n) total time.",
          },
          {
            line: "prev2, prev1 = prev1, max(prev1, prev2 + x)",
            explanation:
              "Simultaneous tuple assignment updates rolling DP states in O(1) space without temporary-variable bugs.",
          },
          {
            line: "inf = amount + 1; dp = [inf] * (amount + 1)",
            explanation:
              "Uses `amount + 1` as a clean integer sentinel for unreachable amounts (avoids float('inf') type issues).",
          },
        ],
        complexityAnalysis: {
          time: "O(n) for linear 1D DP; O(n^2) or O(n log n) for LIS; O(amount * len(coins)) for Coin Change",
          space: "O(n) for memoization call stack + cache or tabulation array; O(1) with rolling variables",
          explanation:
            "Total runtime equals (number of distinct DP states) x (transition work per state).",
        },
        variants: [
          {
            name: "Linear Take/Skip 1D DP",
            description:
              "Decide at each index whether to include `nums[i]` (jumping from `i-2`) or skip (`i-1`).",
            exampleProblemId: 153,
          },
          {
            name: "Circular Array 1D DP Split",
            description:
              "Break circular adjacency by taking `max(rob(nums[:-1]), rob(nums[1:]))`.",
            exampleProblemId: 154,
          },
          {
            name: "Unbounded 1D Target DP",
            description:
              "Build `dp[0..amount]` by iterating over available coin denominations.",
            exampleProblemId: 156,
          },
          {
            name: "Patience Sorting / Binary Search LIS",
            description:
              "Maintain smallest tail of increasing subsequences of each length in O(n log n).",
            exampleProblemId: 157,
          },
        ],
        edgeCases: [
          "Empty or length-1 inputs (`House Robber II` with `len(nums) == 1` must return `nums[0]`, not `max(rob([]), rob([]))`)",
          "Leading `'0'` or `'30'` in `Decode Ways` (invalid 1-digit or 2-digit transitions must contribute `0`, not crash)",
          "`amount == 0` in `Coin Change` (must return `0` coins)",
          "All-negative arrays in `Maximum Sum Circular Subarray` (total - min_subarray == 0 would pick empty subarray, so return `max_subarray` when `max_subarray < 0`)",
        ],
        commonMistakes: [
          {
            mistake: "Forgetting base cases or returning `float('inf')` without checking for impossibility.",
            fix: "Always define `dp[0]` explicitly and check `if dp[amount] > amount: return -1`.",
          },
          {
            mistake: "Using `@cache` on a nested helper without clearing or hitting recursion limit for `n > 1000`.",
            fix: "For `n > 1000` in Python, prefer bottom-up tabulation to avoid `RecursionError` and stack overhead.",
          },
          {
            mistake: "In `House Robber II`, forgetting the `len(nums) == 1` guard before slicing `nums[:-1]` and `nums[1:]`.",
            fix: "Return `nums[0]` immediately if `len(nums) == 1`.",
          },
        ],
        interviewTips: [
          "Always narrate the 4-step DP recipe: (1) State definition, (2) Recurrence, (3) Base case, (4) Iteration order & space optimization.",
          "Write Top-Down Memoization first if the recurrence is tricky, then convert to Bottom-Up Tabulation (and O(1) space if asked).",
          "Self-assessment Q: Why does `Longest Increasing Subsequence` have an `O(n log n)` solution? Answer: `tails[k]` stores the smallest possible ending value of any increasing subsequence of length `k + 1`, which is strictly increasing, allowing `bisect_left`.",
          "Completion checklist: [x] Write both memoized and tabulated versions of House Robber [x] Optimize Fibonacci/Robber to O(1) space [x] Handle `0` and negative-only edge cases.",
        ],
        practiceBridge:
          "Start with foundational 1D recurrences (151, 152, 153, 154), practice string/digit DP (155, 158), master target-sum DP (156) and O(n log n) LIS (157), and finish with Kadane-complement & two-state parity DP (159, 160).",
        summaryTakeaways: [
          "Top-Down Memoization = recursion + `@cache`; Bottom-Up Tabulation = iterative `dp` array.",
          "Runtime = `#states * work_per_state`.",
          "Convert `O(n)` tabulation to `O(1)` space whenever `dp[i]` only reads a constant window behind `i`.",
          "For `n > 1000` in Python, bottom-up tabulation avoids `RecursionError`.",
        ],
      },
    },
    topics: [
      {
        id: "phase-16-memo-tab",
        phaseId: "phase-16",
        title: "Memoization vs. Tabulation & Linear DP",
        summary: "State definition, recurrence design, top-down caching, and bottom-up space optimization.",
        order: 1,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-16-sub-1",
            title: "Top-Down Memoization with @functools.cache",
            order: 1,
            summary: "Translate recursive relations into O(states) cached functions.",
          },
          {
            id: "phase-16-sub-2",
            title: "Bottom-Up Tabulation & Rolling O(1) Space",
            order: 2,
            summary: "Order state dependencies iteratively and compress constant lookbacks.",
          },
        ],
        resources: [
          {
            id: "res-p16-py-cache",
            title: "Python Docs: functools.cache",
            url: "https://docs.python.org/3/library/functools.html#functools.cache",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p16-cp-intro",
            title: "CP-Algorithms: Intro to Dynamic Programming",
            url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p16-mit-lec15",
            title: "MIT 6.006 Lecture 15: Dynamic Programming I",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec15/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "phase-16-subseq-string",
        phaseId: "phase-16",
        title: "Subsequence, String & Circular 1D DP",
        summary: "Unbounded coin DP, O(n log n) LIS, Word Break prefix DP, and parity state machines.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-16-sub-3",
            title: "Coin Change & Word Break Prefix DP",
            order: 1,
            summary: "Iterate over targets or string prefixes with dictionary lookups.",
          },
          {
            id: "phase-16-sub-4",
            title: "LIS & Two-State Parity DP",
            order: 2,
            summary: "Combine binary search patience sorting and even/odd state tracking.",
          },
        ],
        resources: [
          {
            id: "res-p16-cp-lis",
            title: "CP-Algorithms: Longest Increasing Subsequence",
            url: "https://cp-algorithms.com/sequences/longest_increasing_subsequence.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p16-gfg-dp",
            title: "GeeksforGeeks: Dynamic Programming",
            url: "https://www.geeksforgeeks.org/dsa/dynamic-programming/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p16-mit-lec16",
            title: "MIT 6.006 Lecture 16: Dynamic Programming II",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec16/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
    ],
    problemIds: [151, 152, 153, 154, 155, 156, 157, 158, 159, 160],
    resources: [
      {
        id: "res-p16-py-lru",
        title: "Python Docs: functools.lru_cache",
        url: "https://docs.python.org/3/library/functools.html#functools.lru_cache",
        kind: "python_docs",
        source: "Python 3 Docs",
      },
      {
        id: "res-p16-cp-intro-main",
        title: "CP-Algorithms: Intro to Dynamic Programming",
        url: "https://cp-algorithms.com/dynamic_programming/intro-to-dp.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
    ],
  },
  {
    id: "phase-17",
    order: 17,
    title: "Dynamic Programming: 2D & Intervals",
    subtitle: "Model grid paths, dual strings, 0/1 vs. unbounded knapsack, state machines, and interval DP.",
    summary:
      "Extend DP to two dimensions: 2D grid traversal, two-string alignment (LCS & Edit Distance), 0/1 vs. unbounded knapsack loop direction, stock state machines, and interval DP (`Burst Balloons`).",
    estimatedWeeks: 2,
    visualizerId: "dp-2d",
    lesson: {
      id: "lesson-phase-17",
      phaseId: "phase-17",
      title: "2D Grid, Dual-Sequence, Knapsack & Interval DP",
      visualizerId: "dp-2d",
      estimatedMinutes: 70,
      sections: {
        overview:
          "When a subproblem depends on two changing parameters—such as `(row, col)` in a grid, `(i, j)` indices across two strings, `(item_idx, remaining_capacity)` in Knapsack, `(day, holding_state)` in stock trading, or `(left, right)` boundaries in Interval DP—we use 2D Dynamic Programming. Almost every 2D DP table can be compressed to a 1D rolling row `O(min(m, n))` or `O(target)` by carefully choosing the inner loop direction: iterate BACKWARD for 0/1 Knapsack (so each item is used at most once) and FORWARD for Unbounded Knapsack (so items can be reused).",
        prerequisites: [
          "1D Memoization and Tabulation from Phase 16",
          "2D matrix indexing and boundary initialization",
          "Understanding combinations vs. permutations in target-sum recurrences",
        ],
        whenToUse: [
          "Counting or optimizing paths in a 2D grid with right/down moves (`Unique Paths`, `Minimum Path Sum`)",
          "Comparing or transforming two sequences (`Longest Common Subsequence`, `Edit Distance`)",
          "Subset sum / 0/1 Knapsack (`Partition Equal Subset Sum`, `Target Sum`) and Unbounded Knapsack (`Coin Change II`)",
          "Interval merging or bursting where the last action splits `[l, r]` into `[l, k]` and `[k, r]` (`Burst Balloons`)",
        ],
        whenNotToUse: [
          "Grid movement can go in all 4 directions with non-DAG cycles (use BFS/Dijkstra instead of DP)",
          "Single-sequence problems without a second dimension (use 1D DP)",
        ],
        coreInvariants: [
          "Dual-Sequence Invariant: `dp[i][j]` represents the optimal answer for prefixes `s1[:i]` and `s2[:j]`, with row `0` and col `0` serving as empty-string base cases.",
          "0/1 Knapsack Loop Direction: in 1D rolling space, `for s in range(target, num - 1, -1)` ensures `dp[s - num]` still holds the previous item's row (each item used at most once).",
          "Unbounded Knapsack Combinations (`Coin Change II`): outer loop over `coins`, inner loop forward `for a in range(c, amount + 1)` counts unique *combinations* (order-independent), whereas outer loop over `amount` counts *permutations*.",
          "Interval DP Invariant (`Burst Balloons`): `dp[l][r]` represents bursting all balloons strictly inside `(l, r)` by choosing which balloon `k` is burst *last* so its neighbors `nums[l]` and `nums[r]` remain intact.",
        ],
        visualWalkthrough:
          "Trace `Longest Common Subsequence` for `text1 = \"abc\"`, `text2 = \"ac\"`:\n- Create `(4 x 3)` table initialized to `0` (`dp[0][*] = 0`, `dp[*][0] = 0`).\n- `i=1 ('a')`: `j=1 ('a')` match -> `1 + dp[0][0] = 1`; `j=2 ('c')` mismatch -> `max(dp[0][2], dp[1][1]) = 1`.\n- `i=2 ('b')`: `j=1 ('a')` -> `max(dp[1][1], dp[2][0]) = 1`; `j=2 ('c')` -> `max(dp[1][2], dp[2][1]) = 1`.\n- `i=3 ('c')`: `j=1 ('a')` -> `1`; `j=2 ('c')` match -> `1 + dp[2][1] = 2`.\nAnswer `dp[3][2] = 2` (`\"ac\"`).\nNow trace 0/1 Knapsack (`Partition Equal Subset Sum`, `nums = [1, 5, 11, 5]`, `target = 11`):\n- `dp = [True] + [False] * 11`.\n- Process `1`: backward `11..1` -> `dp[1] = True`.\n- Process `5`: backward `11..5` -> `dp[6] = True, dp[5] = True`.\n- Process `11`: `dp[11] = True` -> return `True`!",
        pythonTemplate: `# 1. Dual-Sequence 2D DP with 1D Space Optimization (LCS)
def longest_common_subsequence(text1: str, text2: str) -> int:
    if len(text1) < len(text2):
        text1, text2 = text2, text1
    prev = [0] * (len(text2) + 1)
    for ch1 in text1:
        curr = [0] * (len(text2) + 1)
        for j, ch2 in enumerate(text2, 1):
            if ch1 == ch2:
                curr[j] = prev[j - 1] + 1
            else:
                curr[j] = max(prev[j], curr[j - 1])
        prev = curr
    return prev[-1]


# 2. 0/1 Knapsack Subset DP (Partition Equal Subset Sum)
def can_partition(nums: list[int]) -> bool:
    total = sum(nums)
    if total % 2 == 1:
        return False
    target = total // 2
    dp = [False] * (target + 1)
    dp[0] = True
    for num in nums:
        for s in range(target, num - 1, -1):
            if dp[s - num]:
                dp[s] = True
    return dp[target]


# 3. Interval DP (Burst Balloons)
def max_coins(nums: list[int]) -> int:
    vals = [1] + nums + [1]
    n = len(vals)
    dp = [[0] * n for _ in range(n)]
    for length in range(2, n):
        for left in range(0, n - length):
            right = left + length
            for k in range(left + 1, right):
                dp[left][right] = max(
                    dp[left][right],
                    vals[left] * vals[k] * vals[right] + dp[left][k] + dp[k][right],
                )
    return dp[0][n - 1]`,
        templateAnnotations: [
          {
            line: "if len(text1) < len(text2): text1, text2 = text2, text1",
            explanation:
              "Ensures the rolling 1D array has size `min(m, n) + 1` instead of `max(m, n) + 1`.",
          },
          {
            line: "for s in range(target, num - 1, -1):",
            explanation:
              "Backward iteration guarantees `dp[s - num]` is from the previous item, preventing reusing `num` twice.",
          },
          {
            line: "vals = [1] + nums + [1]",
            explanation:
              "Sentinel `1`s at both ends simplify boundary multiplications for Burst Balloons.",
          },
          {
            line: "for length in range(2, n):",
            explanation:
              "Iterates by increasing interval length so smaller sub-intervals `(left, k)` and `(k, right)` are solved before `(left, right)`.",
          },
        ],
        complexityAnalysis: {
          time: "O(m * n) for Grid & Dual-Sequence DP; O(n * target) for Knapsack; O(n^3) for Interval DP",
          space: "O(min(m, n)) or O(target) with 1D rolling compression; O(n^2) for Interval DP",
          explanation:
            "Every 2D DP fills an `m x n` or `n x target` state space; grid and sequence DPs only read the previous row, compressing space to 1D.",
        },
        variants: [
          {
            name: "2D Grid Path DP",
            description:
              "Accumulate path counts or minimum path sums from top and left neighbors.",
            exampleProblemId: 163,
          },
          {
            name: "Dual-Sequence String DP",
            description:
              "Match or edit prefixes of two strings with insert/delete/replace transitions.",
            exampleProblemId: 165,
          },
          {
            name: "0/1 vs. Unbounded Knapsack DP",
            description:
              "Control item reuse and combination vs. permutation counting via loop order and direction.",
            exampleProblemId: 168,
          },
          {
            name: "State-Machine & Interval DP",
            description:
              "Track discrete agent states (`hold/sold/rest`) or solve intervals by increasing length.",
            exampleProblemId: 170,
          },
        ],
        edgeCases: [
          "Empty string `\"\"` in `Edit Distance` or `LCS` (cost equals length of the other string)",
          "Obstacles at `(0, 0)` or `(m-1, n-1)` in `Unique Paths II` (must return `0`)",
          "Odd total sum in `Partition Equal Subset Sum` or `abs(target) > sum(nums)` in `Target Sum`",
          "Zero-value items in `Target Sum` (e.g., `nums = [0, 0, 0]`, `target = 0` gives `2^3 = 8` ways)",
        ],
        commonMistakes: [
          {
            mistake: "Iterating forward instead of backward in 1D space-optimized 0/1 Knapsack.",
            fix: "Forward iteration turns 0/1 Knapsack into Unbounded Knapsack (reusing the same item multiple times). Always iterate `target` down to `num` for 0/1 Knapsack.",
          },
          {
            mistake: "Swapping outer/inner loops in `Coin Change II`, counting permutations (`1+2` and `2+1`) instead of combinations.",
            fix: "Put `for coin in coins:` as the outer loop and `for a in range(coin, amount + 1):` as the inner loop.",
          },
          {
            mistake: "In `Burst Balloons`, splitting on the *first* balloon burst instead of the *last* balloon burst.",
            fix: "Bursting first leaves adjacent subproblems dependent on each other; bursting `k` *last* decouples `(left, k)` and `(k, right)`.",
          },
        ],
        interviewTips: [
          "Draw the small 2D DP table (3x3 or 4x4) with base-case row 0 and col 0 before coding—it makes off-by-one indices obvious.",
          "Explain the 0/1 vs. Unbounded loop-direction rule clearly; interviewers love seeing that you understand *why* backward vs. forward works.",
          "Self-assessment Q: Why does `Target Sum` reduce to `Subset Sum Count`? Answer: Let `P` be `+` elements and `N` be `-` elements. `P - N = target` and `P + N = total`, so `P = (total + target) / 2`.",
          "Completion checklist: [x] Compress grid/sequence DP to 1D [x] Explain backward vs. forward knapsack loops [x] Solve Burst Balloons by last-balloon choice.",
        ],
        practiceBridge:
          "Begin with 2D Grid DP (161, 162, 163), advance to dual-sequence string DP (164, 165), master 0/1 and unbounded knapsack variants (166, 167, 168), and finish with state-machine DP (169) and interval DP (170).",
        summaryTakeaways: [
          "Grid and dual-sequence DPs compress from `O(m * n)` space to `O(min(m, n))` using a rolling 1D row.",
          "0/1 Knapsack iterates capacity backward; Unbounded Knapsack iterates forward.",
          "Coin-loop-outer counts combinations; amount-loop-outer counts permutations.",
          "Interval DP iterates by increasing `length` and splits on the *last* operation.",
        ],
      },
    },
    topics: [
      {
        id: "phase-17-grid-string",
        phaseId: "phase-17",
        title: "2D Grid & Dual-Sequence DP",
        summary: "Path counting, minimum path sum, LCS, and Edit Distance with rolling-row compression.",
        order: 1,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-17-sub-1",
            title: "2D Grid Traversal & Obstacles",
            order: 1,
            summary: "Accumulate transitions from top and left cells in O(n) space.",
          },
          {
            id: "phase-17-sub-2",
            title: "LCS & Edit Distance (Levenshtein)",
            order: 2,
            summary: "Prefix alignment with insert, delete, and replace transitions.",
          },
        ],
        resources: [
          {
            id: "res-p17-py-lru",
            title: "Python Docs: functools.lru_cache",
            url: "https://docs.python.org/3/library/functools.html#functools.lru_cache",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p17-mit-lec17",
            title: "MIT 6.006 Lecture 17: Dynamic Programming III",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec17/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
          {
            id: "res-p17-mit-lec18",
            title: "MIT 6.006 Lecture 18: Dynamic Programming IV",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec18_pdf/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
      {
        id: "phase-17-knapsack-interval",
        phaseId: "phase-17",
        title: "Knapsack, State-Machine & Interval DP",
        summary: "0/1 vs. unbounded knapsack loops, stock cooldown states, and interval DP.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-17-sub-3",
            title: "0/1 & Unbounded Knapsack Loop Order",
            order: 1,
            summary: "Prevent item reuse with backward loops; count combinations with item-outer loops.",
          },
          {
            id: "phase-17-sub-4",
            title: "State-Machine & Interval DP",
            order: 2,
            summary: "Model cooldown transitions and last-choice interval splits.",
          },
        ],
        resources: [
          {
            id: "res-p17-cp-knapsack",
            title: "CP-Algorithms: Knapsack Problem",
            url: "https://cp-algorithms.com/dynamic_programming/knapsack.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p17-gfg-dp",
            title: "GeeksforGeeks: Dynamic Programming",
            url: "https://www.geeksforgeeks.org/dsa/dynamic-programming/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
          {
            id: "res-p17-mit-6046-lec10",
            title: "MIT 6.046J Lecture 10: Dynamic Programming",
            url: "https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-10-notes/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
    ],
    problemIds: [161, 162, 163, 164, 165, 166, 167, 168, 169, 170],
    resources: [
      {
        id: "res-p17-cp-knapsack-main",
        title: "CP-Algorithms: Knapsack Problem",
        url: "https://cp-algorithms.com/dynamic_programming/knapsack.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "res-p17-mit-lec17-main",
        title: "MIT 6.006 Lecture 17: Dynamic Programming III",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec17/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
  {
    id: "phase-18",
    order: 18,
    title: "Tries, Bit Manipulation & Shortest Paths",
    subtitle: "Index prefixes with Tries, compute in O(1) with bitwise ops, and solve weighted graphs with Dijkstra & Bellman-Ford.",
    summary:
      "Complete the 180-problem roadmap with Prefix Trees (Tries & bitwise Tries), Bit Manipulation (XOR identities & Kernighan's bit count), and Weighted Shortest Paths (Dijkstra's min-heap & Bellman-Ford K-stop relaxation).",
    estimatedWeeks: 2,
    visualizerId: "trie-bit-shortest-path",
    lesson: {
      id: "lesson-phase-18",
      phaseId: "phase-18",
      title: "Tries, Bitwise Identities, Dijkstra & Bellman-Ford",
      visualizerId: "trie-bit-shortest-path",
      estimatedMinutes: 75,
      sections: {
        overview:
          "Phase 18 unifies three high-leverage advanced toolkits. (1) Tries (Prefix Trees) store strings character-by-character so `insert`, `search`, and `startsWith` run in `O(L)` time independent of dictionary size, and also support wildcard `.` DFS and 31-bit binary prefix trees for Maximum XOR. (2) Bit Manipulation exploits `x ^ x = 0`, `x ^ 0 = x`, and Brian Kernighan's `n & (n - 1)` (which clears the lowest set bit) for `O(1)`-space parity and bit-counting. (3) Weighted Shortest Paths use Dijkstra's algorithm (`heapq` min-heap with lazy deletion) for non-negative edge weights in `O(E log V)`, and Bellman-Ford edge relaxation for negative weights or at-most-`K`-stops constraints in `O(K * E)`.",
        prerequisites: [
          "Hash maps and tree traversal from Phases 1 and 9",
          "Min-heaps (`heapq`) from Phase 11",
          "BFS/DFS graph representations from Phase 13",
        ],
        whenToUse: [
          "Autocomplete, prefix matching, wildcard dictionary search, or greedy MSB bit matching (Trie)",
          "Finding a unique element among pairs, counting set bits, or compact DP over bitmasks (Bit Manipulation)",
          "Shortest path or minimax bottleneck path in a weighted graph/grid with non-negative weights (Dijkstra)",
          "Shortest path with negative edge weights or a strict hop/stop budget `<= K` (Bellman-Ford)",
        ],
        whenNotToUse: [
          "Unweighted graphs where every edge has cost 1 (plain BFS is faster in `O(V + E)` without heap log factor)",
          "Dijkstra on graphs with negative edge weights (greedy finalization fails—use Bellman-Ford)",
          "Exact string equality without prefix queries (a plain `set[str]` has lower memory overhead than a Trie)",
        ],
        coreInvariants: [
          "Trie Invariant: each node maps characters to child nodes and carries `is_end: bool`; `startsWith` only checks path existence, while `search` also requires `node.is_end`.",
          "XOR & Kernighan Invariants: `a ^ a = 0` cancels duplicates; `n & (n - 1)` strips the rightmost `1`-bit, so `dp[i] = dp[i & (i - 1)] + 1` counts bits in `O(n)`.",
          "Dijkstra Invariant: when popping `(d, u)` from the min-heap, if `d > dist[u]`, skip it (stale heap entry). The first pop of `u` finalizes its true shortest distance iff all edge weights >= 0.",
          "Bellman-Ford K-Stops Invariant: copy `prev = dist[:]` before each of the `K + 1` rounds so a single round cannot chain multiple edges within the same stop count.",
        ],
        visualWalkthrough:
          "Trace Dijkstra on `Network Delay Time`: `n = 3, k = 1, times = [(1,2,4), (1,3,1), (3,2,2)]`:\n- Init `dist = {1: 0, 2: inf, 3: inf}`, `heap = [(0, 1)]`.\n- Pop `(0, 1)`: relax `1->2` (`dist[2]=4`, push `(4,2)`) and `1->3` (`dist[3]=1`, push `(1,3)`).\n- Pop `(1, 3)`: relax `3->2` (`1 + 2 = 3 < 4` -> `dist[2]=3`, push `(3,2)`).\n- Pop `(3, 2)`: `3 == dist[2]`, no outgoing edges.\n- Pop `(4, 2)`: `4 > dist[2] (3)`, skip stale entry!\nMax distance = `max(0, 3, 1) = 3`.\nNow trace `n & (n - 1)` on `n = 12` (`1100` in binary):\n- `1100 & 1011 = 1000` (count=1)\n- `1000 & 0111 = 0000` (count=2) -> returns `2`.",
        pythonTemplate: `import heapq


class TrieNode:
    def __init__(self) -> None:
        self.children: dict[str, TrieNode] = {}
        self.is_end = False


class Trie:
    def __init__(self) -> None:
        self.root = TrieNode()

    def insert(self, word: str) -> None:
        node = self.root
        for ch in word:
            if ch not in node.children:
                node.children[ch] = TrieNode()
            node = node.children[ch]
        node.is_end = True

    def search(self, word: str) -> bool:
        node = self.root
        for ch in word:
            if ch not in node.children:
                return False
            node = node.children[ch]
        return node.is_end


def dijkstra(n: int, adj: list[list[tuple[int, int]]], start: int) -> list[int]:
    dist = [float("inf")] * n
    dist[start] = 0
    heap: list[tuple[int, int]] = [(0, start)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                heapq.heappush(heap, (d + w, v))
    return [int(x) if x != float("inf") else -1 for x in dist]


def bellman_ford_k_stops(
    n: int, flights: list[list[int]], src: int, dst: int, k: int
) -> int:
    dist = [float("inf")] * n
    dist[src] = 0
    for _ in range(k + 1):
        nxt = dist[:]
        for u, v, w in flights:
            if dist[u] != float("inf") and dist[u] + w < nxt[v]:
                nxt[v] = dist[u] + w
        dist = nxt
    return -1 if dist[dst] == float("inf") else int(dist[dst])`,
        templateAnnotations: [
          {
            line: "if d > dist[u]: continue",
            explanation:
              "Lazy deletion skips outdated heap entries instead of implementing decrease-key.",
          },
          {
            line: "nxt = dist[:]",
            explanation:
              "Snapshotting `dist` ensures each iteration relaxes at most one additional edge (preventing > `k + 1` edges in one pass).",
          },
          {
            line: "node.children: dict[str, TrieNode]",
            explanation:
              "Using a dict per TrieNode avoids allocating 26-element arrays for sparse alphabets.",
          },
        ],
        complexityAnalysis: {
          time: "O(L) per Trie op; O(E log V) for Dijkstra; O(K * E) for K-stop Bellman-Ford; O(n) for Kernighan DP",
          space: "O(total_chars) for Trie; O(V + E) for Dijkstra; O(V) for Bellman-Ford",
          explanation:
            "Dijkstra pushes at most O(E) entries to the min-heap (`O(log E) = O(log V)` per push/pop). Bellman-Ford runs `K + 1` passes over `E` edges.",
        },
        variants: [
          {
            name: "Wildcard Trie DFS",
            description:
              "Branch over all `node.children.values()` when matching `.` in a Trie.",
            exampleProblemId: 172,
          },
          {
            name: "Bitwise Prefix Set / XOR Trie",
            description:
              "Greedily match opposite bits from MSB (bit 30) down to LSB (bit 0) to maximize XOR.",
            exampleProblemId: 173,
          },
          {
            name: "Minimax Grid Dijkstra",
            description:
              "Replace path sum `d + w` with `max(d, edge_cost)` to minimize maximum effort or water level.",
            exampleProblemId: 179,
          },
          {
            name: "K-Stop Bellman-Ford",
            description:
              "Snapshot distances each round to enforce at most `K + 1` edges.",
            exampleProblemId: 178,
          },
        ],
        edgeCases: [
          "Disconnected nodes in `Network Delay Time` (any node still at `inf` means return `-1`)",
          "Single-cell grid `[[0]]` in `Path With Minimum Effort` or `Swim in Rising Water`",
          "Empty Trie or searching a prefix that is not a complete word (`is_end == False`)",
          "Python arbitrary-precision integers in bit manipulation (mask with `0xFFFFFFFF` if negative 32-bit ints appear)",
        ],
        commonMistakes: [
          {
            mistake: "Omitting `if d > dist[u]: continue` in Dijkstra.",
            fix: "Without skipping stale heap entries, Dijkstra can re-expand nodes multiple times and TLE on dense graphs.",
          },
          {
            mistake: "Mutating `dist` in-place during Bellman-Ford for `Cheapest Flights Within K Stops`.",
            fix: "Always read from `dist` and write to `nxt = dist[:]` so one iteration uses at most 1 extra flight.",
          },
          {
            mistake: "Marking `visited` on enqueue in Dijkstra instead of on pop / distance improvement.",
            fix: "Unlike unweighted BFS, a shorter weighted path to `v` can be discovered later; always relax via `if d + w < dist[v]:`.",
          },
        ],
        interviewTips: [
          "State upfront why Dijkstra requires non-negative weights (a negative edge could later reduce an already-popped node's distance).",
          "In `Maximum XOR of Two Numbers`, mention both the `O(32 * n)` prefix-hash-set trick (`mask` + `candidate ^ p in prefixes`) and the bitwise Trie.",
          "Self-assessment Q: Why does `Swim in Rising Water` work with BOTH Grid Dijkstra (`O(n^2 log n)`) and Binary Search + BFS (`O(n^2 log n)`) and Kruskal/DSU (`O(n^2 log n)`)? Answer: Because we only care about the minimax threshold along the path, not the sum of weights.",
          "Completion checklist: [x] Implement Trie insert/search/wildcard [x] Use XOR and `n & (n - 1)` [x] Write Dijkstra with lazy deletion [x] Write K-stop Bellman-Ford with `nxt = dist[:]`.",
        ],
        practiceBridge:
          "Build Trie fundamentals (171, 172), bridge Tries & bits with Maximum XOR (173), drill bit manipulation (174, 175, 176), and finish the 180-problem curriculum with Dijkstra (177), K-stop Bellman-Ford (178), and minimax grid Dijkstra (179, 180).",
        summaryTakeaways: [
          "Tries give `O(L)` prefix operations independent of dictionary size.",
          "`x ^ x = 0` and `n & (n - 1)` power `O(1)`-space bit manipulation.",
          "Dijkstra (`O(E log V)`) uses a min-heap + `if d > dist[u]: continue` for non-negative weights.",
          "Bellman-Ford (`O(K * E)`) snapshots `nxt = dist[:]` per round for `<= K` stops or negative weights.",
        ],
      },
    },
    topics: [
      {
        id: "phase-18-tries-bits",
        phaseId: "phase-18",
        title: "Tries & Bit Manipulation",
        summary: "Prefix trees, wildcard search, XOR properties, and Kernighan's bit counting.",
        order: 1,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-18-sub-1",
            title: "Prefix Trees (Trie) & Wildcard DFS",
            order: 1,
            summary: "Implement O(L) insert/search/startsWith and recursive '.' matching.",
          },
          {
            id: "phase-18-sub-2",
            title: "XOR Identities, Kernighan's Trick & Bitwise Tries",
            order: 2,
            summary: "Use `x ^ x = 0`, `n & (n - 1)`, and MSB-first bitwise prefix matching.",
          },
        ],
        resources: [
          {
            id: "res-p18-py-bits",
            title: "Python Docs: Bitwise Operations on Integer Types",
            url: "https://docs.python.org/3/builtins/stdtypes.html#bitwise-operations-on-integer-types",
            kind: "python_docs",
            source: "Python 3 Docs",
          },
          {
            id: "res-p18-cp-bits",
            title: "CP-Algorithms: Bit Manipulation",
            url: "https://cp-algorithms.com/algebra/bit-manipulation.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p18-gfg-trie",
            title: "GeeksforGeeks: Trie Insert and Search",
            url: "https://www.geeksforgeeks.org/dsa/trie-insert-and-search/",
            kind: "gfg",
            source: "GeeksforGeeks",
          },
        ],
      },
      {
        id: "phase-18-shortest-paths",
        phaseId: "phase-18",
        title: "Weighted Shortest Paths (Dijkstra & Bellman-Ford)",
        summary: "Min-heap Dijkstra, minimax grid Dijkstra, and K-stop Bellman-Ford relaxation.",
        order: 2,
        estimatedMinutes: 90,
        subtopics: [
          {
            id: "phase-18-sub-3",
            title: "Dijkstra's Algorithm & Grid Minimax",
            order: 1,
            summary: "Use `heapq` with lazy deletion (`if d > dist[u]: continue`).",
          },
          {
            id: "phase-18-sub-4",
            title: "Bellman-Ford & K-Stop Relaxation",
            order: 2,
            summary: "Handle negative weights or bounded-hop constraints with `nxt = dist[:]`.",
          },
        ],
        resources: [
          {
            id: "res-p18-cp-dijkstra",
            title: "CP-Algorithms: Dijkstra's Algorithm",
            url: "https://cp-algorithms.com/graph/dijkstra.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p18-cp-bellman",
            title: "CP-Algorithms: Bellman-Ford Algorithm",
            url: "https://cp-algorithms.com/graph/bellman_ford.html",
            kind: "cp_algorithms",
            source: "CP-Algorithms",
          },
          {
            id: "res-p18-mit-lec13",
            title: "MIT 6.006 Lecture 13: Dijkstra's Algorithm",
            url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec13/",
            kind: "mit_ocw",
            source: "MIT OCW",
          },
        ],
      },
    ],
    problemIds: [171, 172, 173, 174, 175, 176, 177, 178, 179, 180],
    resources: [
      {
        id: "res-p18-cp-dijkstra-sparse",
        title: "CP-Algorithms: Dijkstra on Sparse Graphs",
        url: "https://cp-algorithms.com/graph/dijkstra_sparse.html",
        kind: "cp_algorithms",
        source: "CP-Algorithms",
      },
      {
        id: "res-p18-mit-lec12",
        title: "MIT 6.006 Lecture 12: Bellman-Ford",
        url: "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/mit6_006s20_lec12/",
        kind: "mit_ocw",
        source: "MIT OCW",
      },
    ],
  },
];


export const dsaProblems121To180: DSAProblem[] = [
  // Phase 13 (121–130): Graphs — BFS, DFS & Matrix Traversal
  {
    id: 121,
    slug: "find-if-path-exists-in-graph",
    title: "Find if Path Exists in Graph",
    phaseOrder: 13,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/find-if-path-exists-in-graph/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Graph BFS / DFS / DSU",
    subPattern: "Graph Reachability",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V + E)",
    hints: [
      "Convert the undirected edge list into an adjacency list before traversing.",
      "Track visited nodes on enqueue (BFS) or entry (DFS) so cycles do not loop infinitely.",
    ],
    keyInsight:
      "Undirected reachability reduces to checking whether `destination` is visited during a BFS or DFS starting from `source`.",
    approachSteps: [
      "Handle `source == destination` immediately by returning `True`.",
      "Build an undirected adjacency list `adj[u].append(v)` and `adj[v].append(u)`.",
      "Run BFS with `deque([source])` and `visited = {source}`; return `True` as soon as `destination` is seen.",
      "Return `False` if the queue empties without reaching `destination`.",
    ],
    relatedProblemIds: [122, 124, 133],
    resources: [],
  },
  {
    id: 122,
    slug: "number-of-islands",
    title: "Number of Islands",
    phaseOrder: 13,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/number-of-islands/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Grid Flood-Fill DFS / BFS",
    subPattern: "Connected Components on Grid",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Treat each `'1'` cell as a graph node connected to its 4 cardinal neighbors.",
      "Whenever you find an unvisited `'1'`, increment the island count and sink the entire island.",
    ],
    keyInsight:
      "Each connected component of `'1'`s is one island; flood-filling it to `'0'` (or marking visited) ensures it is counted once.",
    approachSteps: [
      "Iterate over every `(r, c)` in the `m x n` grid.",
      "When `grid[r][c] == '1'`, increment `islands += 1` and launch DFS/BFS from `(r, c)`.",
      "Inside flood-fill, mark visited cells as `'0'` and explore 4-directional `'1'` neighbors.",
      "Return `islands` after scanning the whole grid.",
    ],
    relatedProblemIds: [123, 127, 128],
    resources: [],
  },
  {
    id: 123,
    slug: "max-area-of-island",
    title: "Max Area of Island",
    phaseOrder: 13,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/max-area-of-island/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Grid Flood-Fill DFS / BFS",
    subPattern: "Component Size Accumulation",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Instead of just sinking the island, have your flood-fill function return the count of cells it visited.",
      "Mark `grid[r][c] = 0` before recursing into neighbors to avoid double-counting.",
    ],
    keyInsight:
      "DFS returns `1 + sum(dfs(nr, nc) for 4 neighbors)` for each `'1'` cell, yielding the exact component area in a single pass.",
    approachSteps: [
      "Scan every `(r, c)` in `grid`; if `grid[r][c] == 1`, compute `area = dfs(r, c)`.",
      "In `dfs(r, c)`, check bounds and `grid[r][c] == 1`; if invalid, return `0`.",
      "Set `grid[r][c] = 0` and return `1 + dfs(r+1,c) + dfs(r-1,c) + dfs(r,c+1) + dfs(r,c-1)`.",
      "Track and return the maximum area seen.",
    ],
    relatedProblemIds: [122, 127, 128],
    resources: [],
  },
  {
    id: 124,
    slug: "clone-graph",
    title: "Clone Graph",
    phaseOrder: 13,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/clone-graph/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Graph DFS / BFS + Map",
    subPattern: "Isomorphic Graph Cloning",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V)",
    hints: [
      "Use a hash map `old_to_new` mapping each original `Node` to its cloned `Node`.",
      "Insert `old_to_new[node] = Node(node.val)` BEFORE recursing on neighbors so cycles reuse the already-created clone.",
    ],
    keyInsight:
      "A hash map `old_to_new` simultaneously serves as the visited set and the lookup table for wiring cloned neighbor references.",
    approachSteps: [
      "Return `None` if `node is None`.",
      "In `dfs(curr)`, if `curr in old_to_new`, return `old_to_new[curr]`.",
      "Create `copy = Node(curr.val)` and store `old_to_new[curr] = copy` immediately.",
      "For each `nei` in `curr.neighbors`, append `dfs(nei)` to `copy.neighbors`, then return `copy`.",
    ],
    relatedProblemIds: [121, 122],
    resources: [],
  },
  {
    id: 125,
    slug: "rotting-oranges",
    title: "Rotting Oranges",
    phaseOrder: 13,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/rotting-oranges/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Multi-Source Grid BFS",
    subPattern: "Simultaneous Wavefront Spread",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Seed ALL initially rotten oranges (`2`) into the queue at minute 0 before starting BFS.",
      "Count fresh oranges (`1`) upfront so you know whether any remain unreachable at the end.",
    ],
    keyInsight:
      "Multi-source BFS advances all rotten wavefronts one minute per BFS level; the last minute at which a fresh orange rots is the minimum time.",
    approachSteps: [
      "Scan the grid: enqueue all `(r, c)` with value `2` and count `fresh` cells with value `1`.",
      "If `fresh == 0`, return `0` immediately.",
      "Process the queue level by level (`for _ in range(len(queue)):`); rot adjacent `1`s, decrement `fresh`, and enqueue them.",
      "Increment `minutes` after each level that rotted at least one orange; return `minutes` if `fresh == 0` else `-1`.",
    ],
    relatedProblemIds: [126, 129, 130],
    resources: [],
  },
  {
    id: 126,
    slug: "walls-and-gates",
    title: "Walls and Gates",
    phaseOrder: 13,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/walls-and-gates/",
    difficulty: "Medium",
    isPremium: true,
    pattern: "Multi-Source Grid BFS",
    subPattern: "Shortest Distance to Nearest Source",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Instead of running BFS from each empty room (`INF`), start multi-source BFS from all gates (`0`) simultaneously.",
      "Only update and enqueue a neighbor if its current value is `INF` (`2147483647`).",
    ],
    keyInsight:
      "Running multi-source BFS from all gates at once guarantees the first time an empty room is reached, it receives its exact shortest distance.",
    approachSteps: [
      "Enqueue all `(r, c)` cells where `rooms[r][c] == 0`.",
      "Pop `(r, c)` from the queue and inspect its 4 neighbors `(nr, nc)`.",
      "If `(nr, nc)` is in bounds and `rooms[nr][nc] == INF`, set `rooms[nr][nc] = rooms[r][c] + 1` and enqueue `(nr, nc)`.",
      "Walls (`-1`) and already-visited rooms are naturally skipped.",
    ],
    relatedProblemIds: [125, 129],
    resources: [],
  },
  {
    id: 127,
    slug: "pacific-atlantic-water-flow",
    title: "Pacific Atlantic Water Flow",
    phaseOrder: 13,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/pacific-atlantic-water-flow/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Reverse Ocean DFS / BFS",
    subPattern: "Border-Rooted Reachability",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Instead of flowing downhill from every cell, flow UPHILL (`heights[nr][nc] >= heights[r][c]`) starting from the ocean borders.",
      "Compute two visited sets—`pacific` and `atlantic`—and return their intersection.",
    ],
    keyInsight:
      "Reversing flow direction from the Pacific and Atlantic borders reduces `O((m*n)^2)` per-cell searches to two linear `O(m*n)` traversals.",
    approachSteps: [
      "Create `pacific` and `atlantic` visited sets.",
      "Launch DFS/BFS uphill (`next_height >= curr_height`) from top/left borders for `pacific`, and bottom/right borders for `atlantic`.",
      "Collect all `[r, c]` present in both `pacific` and `atlantic`.",
    ],
    relatedProblemIds: [122, 128],
    resources: [],
  },
  {
    id: 128,
    slug: "surrounded-regions",
    title: "Surrounded Regions",
    phaseOrder: 13,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/surrounded-regions/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Border-Rooted DFS / BFS",
    subPattern: "Boundary-Connected Preservation",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Any `'O'` connected to the matrix border cannot be captured.",
      "Temporarily mark border-connected `'O'`s as `'#'`, flip all remaining `'O'`s to `'X'`, then restore `'#'` to `'O'`.",
    ],
    keyInsight:
      "Marking safe border-connected `'O'` components first avoids having to verify enclosure for every interior `'O'` region.",
    approachSteps: [
      "Run DFS/BFS from all `'O'` cells on the first/last row and first/last column, marking reachable `'O'`s as `'#'`.",
      "Scan the entire board: convert every remaining `'O'` to `'X'` and every `'#'` back to `'O'`.",
    ],
    relatedProblemIds: [122, 127],
    resources: [],
  },
  {
    id: 129,
    slug: "01-matrix",
    title: "01 Matrix",
    phaseOrder: 13,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/01-matrix/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Multi-Source Grid BFS",
    subPattern: "Nearest Zero Distance",
    optimalTime: "O(m * n)",
    optimalSpace: "O(m * n)",
    hints: [
      "Seed all `0` cells into a queue with distance `0`, and initialize `1` cells to `-1` (unvisited).",
      "Each BFS layer sets `dist[nr][nc] = dist[r][c] + 1` on first visit.",
    ],
    keyInsight:
      "Multi-source BFS from all `0`s simultaneously computes the shortest Manhattan distance to a `0` for every cell in one `O(m * n)` pass.",
    approachSteps: [
      "Create `dist` matrix: `0` where `mat[r][c] == 0` (and enqueue `(r, c)`), `-1` where `mat[r][c] == 1`.",
      "While `queue` is non-empty, pop `(r, c)` and check 4 neighbors.",
      "If neighbor `(nr, nc)` is in bounds and `dist[nr][nc] == -1`, set `dist[nr][nc] = dist[r][c] + 1` and enqueue it.",
      "Return `dist`.",
    ],
    relatedProblemIds: [125, 126],
    resources: [],
  },
  {
    id: 130,
    slug: "word-ladder",
    title: "Word Ladder",
    phaseOrder: 13,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/word-ladder/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Shortest-Path Word BFS",
    subPattern: "Implicit State-Space Graph",
    optimalTime: "O(N * L^2)",
    optimalSpace: "O(N * L^2)",
    hints: [
      "If `endWord` is not in `wordList`, return `0` immediately.",
      "Preprocess words into wildcard pattern buckets like `h*t -> [hot, hit]` to find 1-letter neighbors in `O(L^2)` per word.",
    ],
    keyInsight:
      "Pattern bucketing (`word[:i] + '*' + word[i+1:]`) builds adjacency in `O(N * L^2)` instead of `O(N^2 * L)`, and BFS guarantees the shortest transformation length.",
    approachSteps: [
      "If `endWord not in wordList`, return `0`.",
      "Build `patterns[word[:i] + '*' + word[i+1:]].append(word)` for every word in `wordList`.",
      "Run BFS starting from `(beginWord, 1)` with `visited = {beginWord}`.",
      "For each popped `(word, steps)`, iterate its `L` wildcard patterns, visit unvisited neighbors, return `steps + 1` if `nei == endWord`.",
    ],
    relatedProblemIds: [121, 125],
    resources: [],
  },

  // Phase 14 (131–140): Graphs — Topological Sort & Union-Find
  {
    id: 131,
    slug: "course-schedule",
    title: "Course Schedule",
    phaseOrder: 14,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/course-schedule/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Kahn's Topo Sort / 3-Color DFS",
    subPattern: "Directed Cycle Detection",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V + E)",
    hints: [
      "Model `[course, prereq]` as a directed edge `prereq -> course`.",
      "All courses can be finished iff the directed graph has no cycle.",
    ],
    keyInsight:
      "Kahn's algorithm processes all acyclic nodes; if `taken == numCourses`, no cycle exists.",
    approachSteps: [
      "Build `adj[prereq].append(course)` and `indegree[course] += 1`.",
      "Enqueue all courses with `indegree == 0`.",
      "Pop from queue, increment `taken`, decrement neighbors' `indegree`, and enqueue any that hit `0`.",
      "Return `taken == numCourses`.",
    ],
    relatedProblemIds: [132, 139, 140],
    resources: [],
  },
  {
    id: 132,
    slug: "course-schedule-ii",
    title: "Course Schedule II",
    phaseOrder: 14,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/course-schedule-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Kahn's Topological Sort",
    subPattern: "DAG Linearization",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V + E)",
    hints: [
      "Collect each popped node from Kahn's BFS directly into `order`.",
      "If `len(order) != numCourses`, a cycle blocks completion—return `[]`.",
    ],
    keyInsight:
      "Kahn's algorithm naturally outputs a valid topological order as nodes reach `indegree == 0`.",
    approachSteps: [
      "Build directed adjacency list `prereq -> course` and `indegree` array.",
      "Seed `deque` with all `indegree == 0` courses.",
      "Pop `u`, append `u` to `order`, decrement `indegree[v]` for neighbors, and enqueue zeros.",
      "Return `order` if `len(order) == numCourses` else `[]`.",
    ],
    relatedProblemIds: [131, 138, 139],
    resources: [],
  },
  {
    id: 133,
    slug: "number-of-connected-components-in-an-undirected-graph",
    title: "Number of Connected Components in an Undirected Graph",
    phaseOrder: 14,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/number-of-connected-components-in-an-undirected-graph/",
    difficulty: "Medium",
    isPremium: true,
    pattern: "Disjoint Set Union",
    subPattern: "Component Counting",
    optimalTime: "O(V + E * α(V))",
    optimalSpace: "O(V)",
    hints: [
      "Initialize `components = n` in a Union-Find structure.",
      "Every successful `union(u, v)` (where roots differed) merges two components and decrements `components` by `1`.",
    ],
    keyInsight:
      "DSU tracks dynamic component count in `O(V)` space without ever building an adjacency list.",
    approachSteps: [
      "Initialize `parent = list(range(n))`, `rank = [0] * n`, `components = n`.",
      "For each `[u, v]` in `edges`, call `union(u, v)`.",
      "If `find(u) != find(v)`, attach smaller rank under larger rank and decrement `components`.",
      "Return `components`.",
    ],
    relatedProblemIds: [134, 135, 136],
    resources: [],
  },
  {
    id: 134,
    slug: "graph-valid-tree",
    title: "Graph Valid Tree",
    phaseOrder: 14,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/graph-valid-tree/",
    difficulty: "Medium",
    isPremium: true,
    pattern: "Disjoint Set Union",
    subPattern: "Tree Characterization",
    optimalTime: "O(V + E * α(V))",
    optimalSpace: "O(V)",
    hints: [
      "A graph of `n` nodes is a tree iff it has exactly `n - 1` edges AND no cycles (equivalently, 1 connected component).",
      "Fail fast if `len(edges) != n - 1`.",
    ],
    keyInsight:
      "Checking `len(edges) == n - 1` plus ensuring every `union(u, v)` succeeds (no cycle) proves both acyclicity and full connectivity.",
    approachSteps: [
      "If `len(edges) != n - 1`, return `False`.",
      "Initialize Union-Find of size `n`.",
      "For each `(u, v)` in `edges`, if `not union(u, v)`, return `False` (cycle detected).",
      "Return `True`.",
    ],
    relatedProblemIds: [133, 136],
    resources: [],
  },
  {
    id: 135,
    slug: "number-of-provinces",
    title: "Number of Provinces",
    phaseOrder: 14,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/number-of-provinces/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Disjoint Set Union / DFS",
    subPattern: "Adjacency Matrix Components",
    optimalTime: "O(n^2)",
    optimalSpace: "O(n)",
    hints: [
      "Since `isConnected` is symmetric, you only need to inspect the upper triangle `j > i`.",
      "Either union `(i, j)` whenever `isConnected[i][j] == 1` or run DFS over `0..n-1` with a `visited` set.",
    ],
    keyInsight:
      "Counting provinces on an `n x n` adjacency matrix is identical to counting connected components.",
    approachSteps: [
      "Initialize DSU with `n` provinces (`components = n`).",
      "Loop `i` from `0` to `n - 1` and `j` from `i + 1` to `n - 1`.",
      "Whenever `isConnected[i][j] == 1`, call `union(i, j)`.",
      "Return `dsu.components`.",
    ],
    relatedProblemIds: [133, 134],
    resources: [],
  },
  {
    id: 136,
    slug: "redundant-connection",
    title: "Redundant Connection",
    phaseOrder: 14,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/redundant-connection/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Disjoint Set Union Cycle Check",
    subPattern: "First Cycle-Forming Edge",
    optimalTime: "O(n * α(n))",
    optimalSpace: "O(n)",
    hints: [
      "Process edges in order from left to right using Union-Find.",
      "The first edge `[u, v]` where `find(u) == find(v)` closes the unique cycle.",
    ],
    keyInsight:
      "Because a tree of `n` nodes plus 1 extra edge contains a single cycle, the first edge whose endpoints are already connected is the redundant edge.",
    approachSteps: [
      "Initialize Union-Find for nodes `1..n` (size `n + 1`).",
      "Iterate `[u, v]` through `edges`.",
      "If `not dsu.union(u, v)`, return `[u, v]`.",
    ],
    relatedProblemIds: [133, 134],
    resources: [],
  },
  {
    id: 137,
    slug: "accounts-merge",
    title: "Accounts Merge",
    phaseOrder: 14,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/accounts-merge/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Disjoint Set Union + Sort",
    subPattern: "Entity Deduplication via Shared Keys",
    optimalTime: "O(N * K log(N * K))",
    optimalSpace: "O(N * K)",
    hints: [
      "Union account indices (not raw email strings) whenever two accounts share an email.",
      "Use an `email_to_acc_id` dictionary to link any repeated email to its first seen account index.",
    ],
    keyInsight:
      "Mapping each email to the first account index that owns it lets DSU merge transitive account groups in near-linear time before sorting each group's emails.",
    approachSteps: [
      "Initialize DSU of size `len(accounts)` and `email_to_id = {}`.",
      "For each account `i` and each email `e` in `accounts[i][1:]`: if `e` in `email_to_id`, `union(i, email_to_id[e])`; else `email_to_id[e] = i`.",
      "Group all emails by `dsu.find(owner_id)`.",
      "For each root group, emit `[accounts[root][0]] + sorted(emails)`.",
    ],
    relatedProblemIds: [133, 135],
    resources: [],
  },
  {
    id: 138,
    slug: "minimum-height-trees",
    title: "Minimum Height Trees",
    phaseOrder: 14,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/minimum-height-trees/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Topological Leaf Peeling",
    subPattern: "Tree Centroid Finding",
    optimalTime: "O(V)",
    optimalSpace: "O(V)",
    hints: [
      "A tree can have at most 2 centroids (roots that minimize height).",
      "Repeatedly peel all current degree-1 leaves layer by layer until `<= 2` nodes remain.",
    ],
    keyInsight:
      "Peeling degree-1 leaves inward from the perimeter is the undirected analog of Kahn's algorithm and always converges on the 1 or 2 tree centroids.",
    approachSteps: [
      "If `n <= 2`, return `list(range(n))`.",
      "Build adjacency sets and initialize `leaves` with all nodes of degree `1`.",
      "While `remaining > 2`, pop all current `leaves`, decrement `remaining`, remove each leaf from its neighbor, and enqueue new degree-1 leaves.",
      "Return the remaining `leaves`.",
    ],
    relatedProblemIds: [131, 132],
    resources: [],
  },
  {
    id: 139,
    slug: "alien-dictionary",
    title: "Alien Dictionary",
    phaseOrder: 14,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/alien-dictionary/",
    difficulty: "Hard",
    isPremium: true,
    pattern: "Prefix Graph + Kahn's Topo Sort",
    subPattern: "Lexicographical Order Inference",
    optimalTime: "O(C)",
    optimalSpace: "O(U + min(U^2, N))",
    hints: [
      "Compare adjacent words `w1, w2` at their first differing character to add edge `c1 -> c2`.",
      "Watch for the invalid prefix case: `len(w1) > len(w2)` and `w1.startswith(w2)` must return `\"\"`.",
    ],
    keyInsight:
      "The first mismatch between consecutive sorted words reveals one directed ordering constraint; Kahn's topological sort over all unique characters produces the alien alphabet or detects a contradiction.",
    approachSteps: [
      "Initialize `adj` and `indegree` for every unique character across all words.",
      "For each adjacent pair `(w1, w2)`: if `len(w1) > len(w2)` and `w1.startswith(w2)`, return `\"\"`.",
      "Find the first index `j` where `w1[j] != w2[j]`, add edge `w1[j] -> w2[j]` (if not already present), and `break`.",
      "Run Kahn's algorithm; return `\"\".join(order)` if `len(order) == len(indegree)` else `\"\"`.",
    ],
    relatedProblemIds: [131, 132],
    resources: [],
  },
  {
    id: 140,
    slug: "find-eventual-safe-states",
    title: "Find Eventual Safe States",
    phaseOrder: 14,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/find-eventual-safe-states/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "3-State DFS / Reverse Topo Sort",
    subPattern: "Cycle-Free Terminal Reachability",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V)",
    hints: [
      "A node is safe iff every path from it leads to a terminal node (i.e., it cannot reach any cycle).",
      "Use 3-color DFS (`0=unvisited, 1=visiting/unsafe, 2=safe`) or reverse the edges and run Kahn's from terminal nodes (`outdegree == 0`).",
    ],
    keyInsight:
      "In 3-state DFS, a node transitions to state `2` (safe) if and only if all its outgoing neighbors are safe.",
    approachSteps: [
      "Maintain `state = [0] * n` (`0=unvisited, 1=visiting, 2=safe`).",
      "In `is_safe(u)`: if `state[u] != 0`, return `state[u] == 2`.",
      "Set `state[u] = 1`; if any neighbor `v` fails `is_safe(v)`, return `False` (leaving `u` marked `1`).",
      "Set `state[u] = 2` and return `True`; collect all `i` with `is_safe(i)`.",
    ],
    relatedProblemIds: [131, 132],
    resources: [],
  },

  // Phase 15 (141–150): Greedy Algorithms
  {
    id: 141,
    slug: "assign-cookies",
    title: "Assign Cookies",
    phaseOrder: 15,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/assign-cookies/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Sort + Greedy Two Pointers",
    subPattern: "Sorted Matching",
    optimalTime: "O(m log m + n log n)",
    optimalSpace: "O(m + n)",
    hints: [
      "Sort both `g` (greed factors) and `s` (cookie sizes).",
      "Satisfy the least greedy child first using the smallest cookie that fits.",
    ],
    keyInsight:
      "By an exchange argument, giving a larger cookie than necessary to a less greedy child never helps satisfy more children.",
    approachSteps: [
      "Sort `g` and `s` ascending.",
      "Use pointers `child = 0, cookie = 0`.",
      "If `s[cookie] >= g[child]`, advance `child += 1`; always advance `cookie += 1`.",
      "Return `child`.",
    ],
    relatedProblemIds: [142, 149],
    resources: [],
  },
  {
    id: 142,
    slug: "lemonade-change",
    title: "Lemonade Change",
    phaseOrder: 15,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/lemonade-change/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Greedy Change Tracking",
    subPattern: "Canonical Denomination Preference",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Track counts of `$5` and `$10` bills (`$20` bills are never used to make change).",
      "For a `$20` payment, always give `$10 + $5` before `3 x $5` because `$5` bills are strictly more versatile.",
    ],
    keyInsight:
      "Preserving `$5` bills whenever possible is provably optimal because `$5` can substitute for `$10`, but `$10` cannot substitute for `$5`.",
    approachSteps: [
      "Initialize `five = 0, ten = 0`.",
      "On `5`: `five += 1`. On `10`: require `five >= 1`, do `five -= 1; ten += 1`.",
      "On `20`: if `ten >= 1 and five >= 1`, use one of each; else if `five >= 3`, use `five -= 3`; else return `False`.",
      "Return `True` after processing all customers.",
    ],
    relatedProblemIds: [141, 145],
    resources: [],
  },
  {
    id: 143,
    slug: "jump-game",
    title: "Jump Game",
    phaseOrder: 15,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/jump-game/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Furthest Reach",
    subPattern: "Reachability Frontier",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Track `furthest`, the maximum index reachable from `0..i-1`.",
      "If `i > furthest`, index `i` is unreachable—return `False`.",
    ],
    keyInsight:
      "Since you can jump any distance `<= nums[i]`, the set of reachable indices is always a contiguous prefix `[0, furthest]`.",
    approachSteps: [
      "Initialize `furthest = 0`.",
      "For `i, jump` in `enumerate(nums)`: if `i > furthest`, return `False`.",
      "Update `furthest = max(furthest, i + jump)`.",
      "Return `True`.",
    ],
    relatedProblemIds: [144, 146],
    resources: [],
  },
  {
    id: 144,
    slug: "jump-game-ii",
    title: "Jump Game II",
    phaseOrder: 15,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/jump-game-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy BFS Window",
    subPattern: "Implicit Level-by-Level Jump",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Think of each jump as expanding a BFS window `[l, r]` to `[r + 1, furthest]`.",
      "Only iterate `i` up to `len(nums) - 2` so you don't add a jump at the destination.",
    ],
    keyInsight:
      "Tracking `current_end` (end of current jump's reach) and `furthest` (max reach for next jump) simulates BFS in `O(1)` space.",
    approachSteps: [
      "Initialize `jumps = 0, current_end = 0, furthest = 0`.",
      "For `i` in `range(len(nums) - 1)`: update `furthest = max(furthest, i + nums[i])`.",
      "When `i == current_end`, increment `jumps += 1` and set `current_end = furthest`.",
      "Return `jumps`.",
    ],
    relatedProblemIds: [143, 146],
    resources: [],
  },
  {
    id: 145,
    slug: "gas-station",
    title: "Gas Station",
    phaseOrder: 15,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/gas-station/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Surplus Reset",
    subPattern: "Circular Prefix Deficit Reset",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "If `sum(gas) < sum(cost)`, no circular tour is possible—return `-1`.",
      "If starting at `start` runs out of gas at `i`, no index in `[start..i]` can succeed either, so reset `start = i + 1`.",
    ],
    keyInsight:
      "Global feasibility (`sum(gas) >= sum(cost)`) guarantees a unique valid start, and any deficit resets the candidate start past the failure point.",
    approachSteps: [
      "If `sum(gas) < sum(cost)`, return `-1`.",
      "Initialize `tank = 0, start = 0`.",
      "For `i` in `range(len(gas))`: add `gas[i] - cost[i]` to `tank`; if `tank < 0`, set `start = i + 1` and `tank = 0`.",
      "Return `start`.",
    ],
    relatedProblemIds: [143, 159],
    resources: [],
  },
  {
    id: 146,
    slug: "partition-labels",
    title: "Partition Labels",
    phaseOrder: 15,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/partition-labels/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Last-Index Greedy Window",
    subPattern: "Interval Closure Scan",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Record `last[ch]`, the final index of each character in `s`.",
      "Extend the current partition `end = max(end, last[ch])`; cut a partition whenever `i == end`.",
    ],
    keyInsight:
      "A partition cannot end before the last occurrence of every character inside it, so cutting the moment `i == end` produces the maximum number of parts.",
    approachSteps: [
      "Build `last = {ch: i for i, ch in enumerate(s)}`.",
      "Initialize `start = 0, end = 0, res = []`.",
      "For `i, ch` in `enumerate(s)`: `end = max(end, last[ch])`; if `i == end`, append `end - start + 1` and set `start = i + 1`.",
      "Return `res`.",
    ],
    relatedProblemIds: [143, 144],
    resources: [],
  },
  {
    id: 147,
    slug: "hand-of-straights",
    title: "Hand of Straights",
    phaseOrder: 15,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/hand-of-straights/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Counter + Min-Heap / Sorted Keys",
    subPattern: "Smallest-First Consecutive Grouping",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "If `len(hand) % groupSize != 0`, return `False` immediately.",
      "The smallest remaining card MUST start a consecutive straight of length `groupSize`.",
    ],
    keyInsight:
      "Processing cards in sorted order (via sorted keys or min-heap) forces each remaining minimum card `x` to consume `count[x]` copies of `x, x+1, ..., x+groupSize-1`.",
    approachSteps: [
      "If `len(hand) % groupSize != 0`, return `False`.",
      "Count frequencies with `Counter(hand)` and sort unique keys.",
      "For each `x` in sorted keys with `c = count[x] > 0`, decrement `count[x + k]` by `c` for `k in range(groupSize)`; if any drops below `0`, return `False`.",
      "Return `True`.",
    ],
    relatedProblemIds: [141, 149],
    resources: [],
  },
  {
    id: 148,
    slug: "candy",
    title: "Candy",
    phaseOrder: 15,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/candy/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Two-Pass Greedy / Slope Scan",
    subPattern: "Bidirectional Neighbor Constraint",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Satisfy left-neighbor constraints in a left-to-right pass, then right-neighbor constraints in a right-to-left pass.",
      "Take `max(candies[i], candies[i + 1] + 1)` on the backward pass so left-pass invariants stay intact.",
    ],
    keyInsight:
      "Decoupling left-increasing and right-increasing neighbor rules into two greedy passes satisfies both constraints simultaneously with minimal candies.",
    approachSteps: [
      "Initialize `candies = [1] * n`.",
      "Left-to-right (`1..n-1`): if `ratings[i] > ratings[i-1]`, set `candies[i] = candies[i-1] + 1`.",
      "Right-to-left (`n-2..0`): if `ratings[i] > ratings[i+1]`, set `candies[i] = max(candies[i], candies[i+1] + 1)`.",
      "Return `sum(candies)` (or track up/down/peak slopes in O(1) space).",
    ],
    relatedProblemIds: [145, 150],
    resources: [],
  },
  {
    id: 149,
    slug: "maximum-length-of-pair-chain",
    title: "Maximum Length of Pair Chain",
    phaseOrder: 15,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/maximum-length-of-pair-chain/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Greedy Sort by End",
    subPattern: "Activity Selection",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "Sort pairs by their second element `pair[1]` ascending.",
      "Greedily append any pair whose `pair[0] > prev_end`.",
    ],
    keyInsight:
      "Classic activity-selection exchange argument: choosing the pair with the smallest end value always leaves the largest possible suffix for remaining pairs.",
    approachSteps: [
      "Sort `pairs` by `key=lambda p: p[1]`.",
      "Initialize `prev_end = float('-inf')` and `chain = 0`.",
      "For `start, end` in `pairs`: if `start > prev_end`, increment `chain` and set `prev_end = end`.",
      "Return `chain`.",
    ],
    relatedProblemIds: [141, 150],
    resources: [],
  },
  {
    id: 150,
    slug: "queue-reconstruction-by-height",
    title: "Queue Reconstruction by Height",
    phaseOrder: 15,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/queue-reconstruction-by-height/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Sort Height Desc + Insert",
    subPattern: "Tallest-First Greedy Insertion",
    optimalTime: "O(n^2)",
    optimalSpace: "O(n)",
    hints: [
      "Shorter people are invisible to taller people when counting `k`.",
      "Sort by height descending (`-h`) and `k` ascending, then insert each person at index `k`.",
    ],
    keyInsight:
      "Inserting tallest people first means every person already in the result has height `>= h`, so index `k` is the exact position that gives `k` taller/equal people in front.",
    approachSteps: [
      "Sort `people` by `key=lambda p: (-p[0], p[1])`.",
      "Initialize `queue = []`.",
      "For `person` in `people`: `queue.insert(person[1], person)`.",
      "Return `queue`.",
    ],
    relatedProblemIds: [148, 149],
    resources: [],
  },

  // Phase 16 (151–160): 1D Dynamic Programming
  {
    id: 151,
    slug: "climbing-stairs",
    title: "Climbing Stairs",
    phaseOrder: 16,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/climbing-stairs/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "1D Fibonacci DP",
    subPattern: "Rolling Two-State DP",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "To reach step `i`, you must come from step `i - 1` or step `i - 2`.",
      "Use two rolling variables `prev2, prev1` instead of an `O(n)` array.",
    ],
    keyInsight:
      "`ways(i) = ways(i - 1) + ways(i - 2)` is the Fibonacci recurrence, solvable in `O(n)` time and `O(1)` space.",
    approachSteps: [
      "If `n <= 2`, return `n`.",
      "Initialize `prev2, prev1 = 1, 2`.",
      "Loop `n - 2` times: `prev2, prev1 = prev1, prev2 + prev1`.",
      "Return `prev1`.",
    ],
    relatedProblemIds: [152, 153, 155],
    resources: [],
  },
  {
    id: 152,
    slug: "min-cost-climbing-stairs",
    title: "Min Cost Climbing Stairs",
    phaseOrder: 16,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/min-cost-climbing-stairs/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "1D Linear DP",
    subPattern: "Minimum Cost Recurrence",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "You can start at index `0` or `1` for free; the top is index `len(cost)`.",
      "`dp[i] = min(dp[i-1] + cost[i-1], dp[i-2] + cost[i-2])`.",
    ],
    keyInsight:
      "Tracking the minimum cost to step *past* the last two indices compresses the `O(n)` DP table to `O(1)` space.",
    approachSteps: [
      "Initialize `prev2, prev1 = 0, 0`.",
      "For `i` in `range(2, len(cost) + 1)`: `curr = min(prev1 + cost[i-1], prev2 + cost[i-2])`.",
      "Shift `prev2, prev1 = prev1, curr`.",
      "Return `prev1`.",
    ],
    relatedProblemIds: [151, 153],
    resources: [],
  },
  {
    id: 153,
    slug: "house-robber",
    title: "House Robber",
    phaseOrder: 16,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/house-robber/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Take/Skip 1D DP",
    subPattern: "Non-Adjacent Selection",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "At house `i`, either skip it (`dp[i-1]`) or rob it (`nums[i] + dp[i-2]`).",
      "Both `@cache` top-down and rolling `prev2, prev1` bottom-up give `O(n)` time.",
    ],
    keyInsight:
      "Optimal substructure over prefixes: `dp[i] = max(dp[i - 1], dp[i - 2] + nums[i])`.",
    approachSteps: [
      "Initialize `prev2, prev1 = 0, 0`.",
      "For `x` in `nums`: `prev2, prev1 = prev1, max(prev1, prev2 + x)`.",
      "Return `prev1`.",
    ],
    relatedProblemIds: [154, 152, 160],
    resources: [],
  },
  {
    id: 154,
    slug: "house-robber-ii",
    title: "House Robber II",
    phaseOrder: 16,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/house-robber-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Circular 1D DP Split",
    subPattern: "Linear Reduction",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Since house `0` and house `n - 1` are adjacent, you cannot rob both.",
      "Run linear House Robber on `nums[:-1]` and `nums[1:]` and take the maximum (guarding `len(nums) == 1`).",
    ],
    keyInsight:
      "Breaking the circle into two overlapping linear subproblems (`exclude last` vs. `exclude first`) reuses standard House Robber in `O(1)` space.",
    approachSteps: [
      "If `len(nums) == 1`, return `nums[0]`.",
      "Define `rob_linear(arr)` using `prev2, prev1` rolling DP.",
      "Return `max(rob_linear(nums[:-1]), rob_linear(nums[1:]))`.",
    ],
    relatedProblemIds: [153, 159],
    resources: [],
  },
  {
    id: 155,
    slug: "decode-ways",
    title: "Decode Ways",
    phaseOrder: 16,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/decode-ways/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Rolling 1D DP",
    subPattern: "Digit Partition Counting",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "A single digit `'1'..'9'` contributes `dp[i - 1]` ways; `'0'` cannot stand alone.",
      "A two-digit substring `'10'..'26'` contributes `dp[i - 2]` ways.",
    ],
    keyInsight:
      "Each position `i` sums valid 1-digit (`!= '0'`) and 2-digit (`10 <= val <= 26`) transitions from the previous two states.",
    approachSteps: [
      "If `not s or s[0] == '0'`, return `0`.",
      "Initialize `prev2, prev1 = 1, 1`.",
      "For `i` in `range(1, len(s))`: `curr = 0`; add `prev1` if `s[i] != '0'`; add `prev2` if `10 <= int(s[i-1:i+1]) <= 26`.",
      "Update `prev2, prev1 = prev1, curr`; return `prev1`.",
    ],
    relatedProblemIds: [151, 158],
    resources: [],
  },
  {
    id: 156,
    slug: "coin-change",
    title: "Coin Change",
    phaseOrder: 16,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/coin-change/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Unbounded Knapsack DP",
    subPattern: "Minimum Coin Target DP",
    optimalTime: "O(amount * len(coins))",
    optimalSpace: "O(amount)",
    hints: [
      "Greedy fails on non-canonical coins like `[1, 3, 4]` for `amount = 6`.",
      "Define `dp[a]` = minimum coins to form amount `a`, initialized to `amount + 1`.",
    ],
    keyInsight:
      "`dp[a] = min(dp[a], dp[a - c] + 1)` over all coins `c <= a` explores every combination systematically without exponential recomputation.",
    approachSteps: [
      "Initialize `dp = [amount + 1] * (amount + 1)` with `dp[0] = 0`.",
      "For `a` in `range(1, amount + 1)` and `c` in `coins`: if `a >= c`, `dp[a] = min(dp[a], dp[a - c] + 1)`.",
      "Return `-1` if `dp[amount] > amount` else `dp[amount]`.",
    ],
    relatedProblemIds: [168, 158],
    resources: [],
  },
  {
    id: 157,
    slug: "longest-increasing-subsequence",
    title: "Longest Increasing Subsequence",
    phaseOrder: 16,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/longest-increasing-subsequence/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Patience Sort + Binary Search",
    subPattern: "O(n log n) Subsequence Tail",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    hints: [
      "The `O(n^2)` DP computes `dp[i] = 1 + max(dp[j] for j < i if nums[j] < nums[i])`.",
      "To reach `O(n log n)`, maintain `tails[k]` = smallest possible tail of an increasing subsequence of length `k + 1` and binary-search with `bisect_left`.",
    ],
    keyInsight:
      "Replacing the first element `>= x` in `tails` via `bisect_left` keeps `tails` strictly sorted and maximizes room for future extensions.",
    approachSteps: [
      "Initialize `tails = []`.",
      "For `x` in `nums`: find `idx = bisect_left(tails, x)`.",
      "If `idx == len(tails)`, `tails.append(x)`; else `tails[idx] = x`.",
      "Return `len(tails)`.",
    ],
    relatedProblemIds: [149, 164],
    resources: [],
  },
  {
    id: 158,
    slug: "word-break",
    title: "Word Break",
    phaseOrder: 16,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/word-break/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "1D Prefix DP",
    subPattern: "Dictionary Segmentation",
    optimalTime: "O(n * k^2)",
    optimalSpace: "O(n + M)",
    hints: [
      "Let `dp[i]` be `True` if `s[:i]` can be segmented using `wordDict`.",
      "For each `i`, only check dictionary words (or lengths up to `max_word_len`) ending at `i`.",
    ],
    keyInsight:
      "`dp[i]` is `True` iff there exists a word `w` in `wordDict` matching `s[i - len(w):i]` with `dp[i - len(w)] == True`.",
    approachSteps: [
      "Convert `wordDict` to a set `words` and find `max_len`.",
      "Initialize `dp = [True] + [False] * len(s)`.",
      "For `i` in `range(1, len(s) + 1)` and `l` in `range(1, min(i, max_len) + 1)`: if `dp[i - l]` and `s[i - l:i] in words`, set `dp[i] = True; break`.",
      "Return `dp[-1]`.",
    ],
    relatedProblemIds: [155, 156],
    resources: [],
  },
  {
    id: 159,
    slug: "maximum-sum-circular-subarray",
    title: "Maximum Sum Circular Subarray",
    phaseOrder: 16,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/maximum-sum-circular-subarray/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Kadane Max/Min Complement",
    subPattern: "Circular Subarray Optimization",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "A circular max subarray either does not wrap (standard Kadane `max_sum`) or wraps around (`total_sum - min_sum`).",
      "If all numbers are negative (`max_sum < 0`), return `max_sum` directly because `total_sum - min_sum == 0` would represent an empty subarray.",
    ],
    keyInsight:
      "Maximizing a wrapped subarray is equivalent to minimizing the contiguous middle subarray excluded from it.",
    approachSteps: [
      "Track `cur_max = max_sum = nums[0]`, `cur_min = min_sum = nums[0]`, and `total = sum(nums)`.",
      "Run both max-Kadane and min-Kadane over `nums[1:]`.",
      "If `max_sum < 0`, return `max_sum`; otherwise return `max(max_sum, total - min_sum)`.",
    ],
    relatedProblemIds: [154, 145],
    resources: [],
  },
  {
    id: 160,
    slug: "maximum-alternating-subsequence-sum",
    title: "Maximum Alternating Subsequence Sum",
    phaseOrder: 16,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/maximum-alternating-subsequence-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Two-State Parity DP",
    subPattern: "Even/Odd Index State Machine",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Track two states: `even` (best sum ending with an addition `+x`) and `odd` (best sum ending with a subtraction `-x`).",
      "At each `x`: `even = max(even, odd + x)` and `odd = max(odd, even - x)`.",
    ],
    keyInsight:
      "Maintaining just two parity states (`even` and `odd`) captures all alternating subsequence transitions in `O(1)` space.",
    approachSteps: [
      "Initialize `even = 0, odd = 0`.",
      "For `x` in `nums`: `even, odd = max(even, odd + x), max(odd, even - x)`.",
      "Return `even`.",
    ],
    relatedProblemIds: [153, 169],
    resources: [],
  },

  // Phase 17 (161–170): 2D & Interval Dynamic Programming
  {
    id: 161,
    slug: "unique-paths",
    title: "Unique Paths",
    phaseOrder: 17,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/unique-paths/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "2D Grid DP / Combinatorics",
    subPattern: "Grid Path Counting",
    optimalTime: "O(m * n)",
    optimalSpace: "O(n)",
    hints: [
      "Each cell `(r, c)` can only be reached from `(r - 1, c)` or `(r, c - 1)`.",
      "A single 1D row `dp = [1] * n` updated left-to-right (`dp[c] += dp[c - 1]`) computes the answer in `O(n)` space.",
    ],
    keyInsight:
      "`dp[c] += dp[c - 1]` overwrites the previous row in-place because `dp[c]` (top) and `dp[c - 1]` (left) are the only dependencies.",
    approachSteps: [
      "Initialize `dp = [1] * n`.",
      "Repeat `m - 1` times: for `c` in `range(1, n)`: `dp[c] += dp[c - 1]`.",
      "Return `dp[-1]`.",
    ],
    relatedProblemIds: [162, 163],
    resources: [],
  },
  {
    id: 162,
    slug: "unique-paths-ii",
    title: "Unique Paths II",
    phaseOrder: 17,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/unique-paths-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Obstacle Grid DP",
    subPattern: "2D Grid with Blocked Cells",
    optimalTime: "O(m * n)",
    optimalSpace: "O(n)",
    hints: [
      "Whenever `obstacleGrid[r][c] == 1`, set `dp[c] = 0`.",
      "Check `obstacleGrid[0][0] == 1` at the start and return `0` immediately.",
    ],
    keyInsight:
      "Resetting `dp[c] = 0` on obstacle cells cleanly blocks all paths through them while preserving `O(n)` rolling space.",
    approachSteps: [
      "If `obstacleGrid[0][0] == 1`, return `0`.",
      "Initialize `dp = [0] * cols` with `dp[0] = 1`.",
      "For each row `r` and col `c`: if `obstacleGrid[r][c] == 1`, `dp[c] = 0`; else if `c > 0`, `dp[c] += dp[c - 1]`.",
      "Return `dp[-1]`.",
    ],
    relatedProblemIds: [161, 163],
    resources: [],
  },
  {
    id: 163,
    slug: "minimum-path-sum",
    title: "Minimum Path Sum",
    phaseOrder: 17,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/minimum-path-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Grid Path DP",
    subPattern: "Weighted 2D Grid Optimization",
    optimalTime: "O(m * n)",
    optimalSpace: "O(n)",
    hints: [
      "Initialize the first row as a cumulative prefix sum.",
      "For subsequent rows, `dp[c] = grid[r][c] + min(dp[c], dp[c - 1])` (handling `c == 0` specially).",
    ],
    keyInsight:
      "Using a 1D rolling row `dp` keeps space at `O(n)` while computing `min(top, left) + grid[r][c]`.",
    approachSteps: [
      "Initialize `dp` from `grid[0]` via running prefix sum.",
      "For each row `r` from `1` to `m - 1`: `dp[0] += grid[r][0]`, then for `c` in `1..n-1`, `dp[c] = grid[r][c] + min(dp[c], dp[c - 1])`.",
      "Return `dp[-1]`.",
    ],
    relatedProblemIds: [161, 162, 179],
    resources: [],
  },
  {
    id: 164,
    slug: "longest-common-subsequence",
    title: "Longest Common Subsequence",
    phaseOrder: 17,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/longest-common-subsequence/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Dual-Sequence 2D DP",
    subPattern: "String Alignment",
    optimalTime: "O(m * n)",
    optimalSpace: "O(min(m, n))",
    hints: [
      "If `text1[i - 1] == text2[j - 1]`, extend diagonally: `1 + dp[i - 1][j - 1]`.",
      "Otherwise take `max(dp[i - 1][j], dp[i][j - 1])`.",
    ],
    keyInsight:
      "Comparing prefixes `text1[:i]` and `text2[:j]` compresses to `O(min(m, n))` space by keeping only the previous row.",
    approachSteps: [
      "Swap so `text2` is the shorter string for `O(min(m, n))` space.",
      "Initialize `prev = [0] * (len(text2) + 1)`.",
      "For each char in `text1`, build `curr` using diagonal match (`prev[j-1] + 1`) or `max(prev[j], curr[j-1])`.",
      "Return `prev[-1]`.",
    ],
    relatedProblemIds: [165, 157],
    resources: [],
  },
  {
    id: 165,
    slug: "edit-distance",
    title: "Edit Distance",
    phaseOrder: 17,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/edit-distance/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Levenshtein 2D DP",
    subPattern: "Insert / Delete / Replace DP",
    optimalTime: "O(m * n)",
    optimalSpace: "O(min(m, n))",
    hints: [
      "Base cases: transforming `word1[:i]` to `\"\"` costs `i` deletions; `\"\"` to `word2[:j]` costs `j` insertions.",
      "On mismatch, `1 + min(delete=prev[j], insert=curr[j-1], replace=prev[j-1])`.",
    ],
    keyInsight:
      "Every edit operation maps to one of three adjacent transitions in the `(m+1) x (n+1)` prefix table: top (delete), left (insert), or top-left (replace).",
    approachSteps: [
      "Ensure `word2` is the shorter string; initialize `prev = list(range(len(word2) + 1))`.",
      "For `i, c1` in `enumerate(word1, 1)`: set `curr[0] = i`.",
      "For `j, c2` in `enumerate(word2, 1)`: if `c1 == c2`, `curr[j] = prev[j-1]`; else `curr[j] = 1 + min(prev[j], curr[j-1], prev[j-1])`.",
      "Assign `prev = curr` and return `prev[-1]`.",
    ],
    relatedProblemIds: [164, 166],
    resources: [],
  },
  {
    id: 166,
    slug: "partition-equal-subset-sum",
    title: "Partition Equal Subset Sum",
    phaseOrder: 17,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/partition-equal-subset-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "0/1 Knapsack Subset DP",
    subPattern: "Boolean Reachable Sum",
    optimalTime: "O(n * target)",
    optimalSpace: "O(target)",
    hints: [
      "If `sum(nums)` is odd, equal partition is impossible—return `False`.",
      "Iterate `s` BACKWARD from `target` down to `num` so each number is used at most once.",
    ],
    keyInsight:
      "Partitioning into two equal subsets reduces to checking whether a subset sums to `sum(nums) // 2` via 0/1 Knapsack.",
    approachSteps: [
      "Compute `total = sum(nums)`; if `total % 2 == 1`, return `False`.",
      "Set `target = total // 2` and `dp = [True] + [False] * target`.",
      "For `num` in `nums`: for `s` in `range(target, num - 1, -1)`: `dp[s] = dp[s] or dp[s - num]`.",
      "Return `dp[target]`.",
    ],
    relatedProblemIds: [167, 168],
    resources: [],
  },
  {
    id: 167,
    slug: "target-sum",
    title: "Target Sum",
    phaseOrder: 17,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/target-sum/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "0/1 Knapsack Count DP",
    subPattern: "Algebraic Subset Reduction",
    optimalTime: "O(n * subset_sum)",
    optimalSpace: "O(subset_sum)",
    hints: [
      "Let `P` be the sum of `+` numbers and `N` the sum of `-` numbers: `P - N = target` and `P + N = total`.",
      "Thus `P = (total + target) // 2`; count subsets summing to `P` with backward 0/1 Knapsack.",
    ],
    keyInsight:
      "Algebraically converting `+/-` sign assignments into a non-negative `Subset Sum Count` problem avoids negative DP indices.",
    approachSteps: [
      "Compute `total = sum(nums)`. If `abs(target) > total` or `(total + target) % 2 == 1`, return `0`.",
      "Set `p = (total + target) // 2` and `dp = [1] + [0] * p`.",
      "For `num` in `nums`: for `s` in `range(p, num - 1, -1)`: `dp[s] += dp[s - num]`.",
      "Return `dp[p]`.",
    ],
    relatedProblemIds: [166, 168],
    resources: [],
  },
  {
    id: 168,
    slug: "coin-change-ii",
    title: "Coin Change II",
    phaseOrder: 17,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/coin-change-ii/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Unbounded Knapsack Combinations",
    subPattern: "Order-Independent Counting",
    optimalTime: "O(amount * len(coins))",
    optimalSpace: "O(amount)",
    hints: [
      "Put `for coin in coins:` as the OUTER loop and `for a in range(coin, amount + 1):` as the INNER loop.",
      "Iterating `a` forward allows reusing the same coin multiple times.",
    ],
    keyInsight:
      "Processing one coin denomination at a time guarantees each combination is counted in canonical coin order (avoiding duplicate permutations).",
    approachSteps: [
      "Initialize `dp = [1] + [0] * amount`.",
      "For `coin` in `coins`: for `a` in `range(coin, amount + 1)`: `dp[a] += dp[a - coin]`.",
      "Return `dp[amount]`.",
    ],
    relatedProblemIds: [156, 166, 167],
    resources: [],
  },
  {
    id: 169,
    slug: "best-time-to-buy-and-sell-stock-with-cooldown",
    title: "Best Time to Buy and Sell Stock with Cooldown",
    phaseOrder: 17,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock-with-cooldown/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "State-Machine DP",
    subPattern: "Hold / Sold / Rest Transitions",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "Model 3 states per day: `hold` (currently holding stock), `sold` (just sold today -> must cooldown tomorrow), `rest` (not holding, free to buy).",
      "`hold = max(hold, rest - price)`, `sold = prev_hold + price`, `rest = max(rest, prev_sold)`.",
    ],
    keyInsight:
      "A 3-state finite state machine compresses the entire `(day, state)` DP table into three `O(1)` variables.",
    approachSteps: [
      "Initialize `hold = float('-inf'), sold = 0, rest = 0`.",
      "For `p` in `prices`: `hold, sold, rest = max(hold, rest - p), hold + p, max(rest, sold)`.",
      "Return `max(sold, rest)`.",
    ],
    relatedProblemIds: [160, 153],
    resources: [],
  },
  {
    id: 170,
    slug: "burst-balloons",
    title: "Burst Balloons",
    phaseOrder: 17,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/burst-balloons/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Interval DP",
    subPattern: "Last-Choice Interval Splitting",
    optimalTime: "O(n^3)",
    optimalSpace: "O(n^2)",
    hints: [
      "Pad `nums` with `1` on both ends: `vals = [1] + nums + [1]`.",
      "Define `dp[l][r]` as max coins from bursting all balloons strictly inside `(l, r)`, and choose which balloon `k` is burst LAST.",
    ],
    keyInsight:
      "Choosing the *last* balloon `k` to burst inside `(l, r)` ensures its neighbors are fixed as `vals[l]` and `vals[r]`, making `(l, k)` and `(k, r)` completely independent.",
    approachSteps: [
      "Create `vals = [1] + nums + [1]` of length `n` and `dp = [[0] * n for _ in range(n)]`.",
      "Loop `length` from `2` to `n - 1`, and `left` from `0` to `n - 1 - length` (`right = left + length`).",
      "For `k` in `range(left + 1, right)`: `dp[left][right] = max(dp[left][right], vals[left]*vals[k]*vals[right] + dp[left][k] + dp[k][right])`.",
      "Return `dp[0][n - 1]`.",
    ],
    relatedProblemIds: [164, 165],
    resources: [],
  },

  // Phase 18 (171–180): Tries, Bit Manipulation & Shortest Paths
  {
    id: 171,
    slug: "implement-trie-prefix-tree",
    title: "Implement Trie",
    phaseOrder: 18,
    orderInPhase: 1,
    url: "https://leetcode.com/problems/implement-trie-prefix-tree/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Prefix Tree (Trie)",
    subPattern: "Core Trie Data Structure",
    optimalTime: "O(L) per op",
    optimalSpace: "O(total_chars)",
    hints: [
      "Each `TrieNode` holds `children: dict[str, TrieNode]` and `is_end: bool`.",
      "Share a helper `_find_node(prefix)` between `search` and `startsWith`.",
    ],
    keyInsight:
      "Storing words character-by-character in a prefix tree gives `O(L)` lookup and prefix-matching time independent of how many words are stored.",
    approachSteps: [
      "Define `TrieNode` with `children = {}` and `is_end = False`.",
      "In `insert(word)`, walk/create child nodes per character and set `node.is_end = True`.",
      "Write `_walk(s)` returning the final node or `None`.",
      "`startsWith(p)` returns `_walk(p) is not None`; `search(w)` checks `node is not None and node.is_end`.",
    ],
    relatedProblemIds: [172, 173],
    resources: [],
  },
  {
    id: 172,
    slug: "design-add-and-search-words-data-structure",
    title: "Design Add and Search Words Data Structure",
    phaseOrder: 18,
    orderInPhase: 2,
    url: "https://leetcode.com/problems/design-add-and-search-words-data-structure/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Trie + Wildcard DFS",
    subPattern: "Branching Prefix Search",
    optimalTime: "O(L) add / O(26^L) wildcard search",
    optimalSpace: "O(total_chars + L)",
    hints: [
      "Normal characters follow `node.children[ch]` deterministically.",
      "When encountering `'.'`, recurse over all `child in node.children.values()`.",
    ],
    keyInsight:
      "Combining a standard Trie with recursive DFS handles arbitrary `'.'` wildcards without scanning every stored word.",
    approachSteps: [
      "Implement `addWord` identically to `Trie.insert`.",
      "Implement `dfs(idx, node)`: if `idx == len(word)`, return `node.is_end`.",
      "If `word[idx] == '.'`, return `any(dfs(idx + 1, child) for child in node.children.values())`.",
      "Otherwise check `word[idx] in node.children` and recurse.",
    ],
    relatedProblemIds: [171, 173],
    resources: [],
  },
  {
    id: 173,
    slug: "maximum-xor-of-two-numbers-in-an-array",
    title: "Maximum XOR of Two Numbers in an Array",
    phaseOrder: 18,
    orderInPhase: 3,
    url: "https://leetcode.com/problems/maximum-xor-of-two-numbers-in-an-array/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Bitwise Prefix Set / Trie",
    subPattern: "Greedy MSB Bit Matching",
    optimalTime: "O(n * B)",
    optimalSpace: "O(n)",
    hints: [
      "Build the answer bit-by-bit from MSB (bit 30) down to LSB (bit 0).",
      "At bit `b`, test `candidate = ans | (1 << b)` by checking if two prefixes `p1, p2` satisfy `p1 ^ p2 == candidate` (i.e., `candidate ^ p in prefixes`).",
    ],
    keyInsight:
      "Greedily setting the highest possible bit first via `prefixes` set lookup (`candidate ^ p in prefixes`) or a 0/1 bitwise Trie solves max-XOR in `O(31 * n)`.",
    approachSteps: [
      "Initialize `ans = 0, mask = 0`.",
      "For `b` in `range(30, -1, -1)`: set `mask |= (1 << b)` and `prefixes = {num & mask for num in nums}`.",
      "Set `candidate = ans | (1 << b)`.",
      "If `any((candidate ^ p) in prefixes for p in prefixes)`, set `ans = candidate`.",
      "Return `ans`.",
    ],
    relatedProblemIds: [171, 174],
    resources: [],
  },
  {
    id: 174,
    slug: "single-number",
    title: "Single Number",
    phaseOrder: 18,
    orderInPhase: 4,
    url: "https://leetcode.com/problems/single-number/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Bitwise XOR",
    subPattern: "Self-Inverse Cancellation",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: [
      "XOR is associative and commutative, with `x ^ x = 0` and `x ^ 0 = x`.",
      "XOR all elements together; every pair cancels to `0`, leaving the unique number.",
    ],
    keyInsight:
      "`a ^ b ^ a = b` cancels all duplicate pairs in `O(n)` time and `O(1)` space.",
    approachSteps: [
      "Initialize `acc = 0`.",
      "For `num` in `nums`: `acc ^= num`.",
      "Return `acc`.",
    ],
    relatedProblemIds: [173, 175, 176],
    resources: [],
  },
  {
    id: 175,
    slug: "number-of-1-bits",
    title: "Number of 1 Bits",
    phaseOrder: 18,
    orderInPhase: 5,
    url: "https://leetcode.com/problems/number-of-1-bits/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Kernighan Bit Manipulation",
    subPattern: "Lowest Set Bit Clearing",
    optimalTime: "O(1)",
    optimalSpace: "O(1)",
    hints: [
      "`n & (n - 1)` always clears the rightmost `1`-bit of `n`.",
      "Count how many times you can apply `n &= n - 1` before `n` becomes `0`.",
    ],
    keyInsight:
      "Brian Kernighan's algorithm loops only as many times as there are set bits (at most 32), skipping all zero bits.",
    approachSteps: [
      "Initialize `count = 0`.",
      "While `n > 0`: `n &= n - 1`, `count += 1`.",
      "Return `count`.",
    ],
    relatedProblemIds: [174, 176],
    resources: [],
  },
  {
    id: 176,
    slug: "counting-bits",
    title: "Counting Bits",
    phaseOrder: 18,
    orderInPhase: 6,
    url: "https://leetcode.com/problems/counting-bits/",
    difficulty: "Easy",
    isPremium: false,
    pattern: "Bitwise 1D DP",
    subPattern: "Kernighan / Shift Recurrence",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    hints: [
      "For any `i >= 1`, `i & (i - 1)` has one fewer `1`-bit than `i` and is strictly smaller than `i`.",
      "Alternatively, `dp[i] = dp[i >> 1] + (i & 1)`.",
    ],
    keyInsight:
      "`dp[i] = dp[i & (i - 1)] + 1` computes popcount for every integer `0..n` in `O(1)` per number.",
    approachSteps: [
      "Initialize `dp = [0] * (n + 1)`.",
      "For `i` in `range(1, n + 1)`: `dp[i] = dp[i & (i - 1)] + 1`.",
      "Return `dp`.",
    ],
    relatedProblemIds: [175, 174],
    resources: [],
  },
  {
    id: 177,
    slug: "network-delay-time",
    title: "Network Delay Time",
    phaseOrder: 18,
    orderInPhase: 7,
    url: "https://leetcode.com/problems/network-delay-time/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Dijkstra's Shortest Path",
    subPattern: "Single-Source Weighted Shortest Path",
    optimalTime: "O(E log V)",
    optimalSpace: "O(V + E)",
    hints: [
      "Build a directed weighted adjacency list `adj[u].append((v, w))`.",
      "Run Dijkstra from `k` using `heapq` and skip stale entries (`if d > dist[u]: continue`).",
    ],
    keyInsight:
      "The time for all nodes to receive the signal is the maximum shortest-path distance from `k` across all `n` nodes (or `-1` if any node is unreachable).",
    approachSteps: [
      "Build `adj` from `times` and initialize `dist = {i: float('inf') for i in range(1, n + 1)}` with `dist[k] = 0`.",
      "Push `(0, k)` onto `heap`; while `heap`, pop `(d, u)` and skip if `d > dist[u]`.",
      "Relax `(v, w)` in `adj[u]`: if `d + w < dist[v]`, update `dist[v] = d + w` and push `(d + w, v)`.",
      "Compute `ans = max(dist.values())`; return `-1` if `ans == float('inf')` else `int(ans)`.",
    ],
    relatedProblemIds: [178, 179, 180],
    resources: [],
  },
  {
    id: 178,
    slug: "cheapest-flights-within-k-stops",
    title: "Cheapest Flights Within K Stops",
    phaseOrder: 18,
    orderInPhase: 8,
    url: "https://leetcode.com/problems/cheapest-flights-within-k-stops/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Bellman-Ford (K+1 Steps)",
    subPattern: "Hop-Bounded Shortest Path",
    optimalTime: "O(K * E)",
    optimalSpace: "O(V)",
    hints: [
      "At most `K` stops means at most `K + 1` edges.",
      "Run `K + 1` Bellman-Ford rounds, snapshotting `nxt = dist[:]` at the start of each round.",
    ],
    keyInsight:
      "Snapshotting `dist` into `nxt` before relaxing edges guarantees round `r` only considers paths with at most `r` flights.",
    approachSteps: [
      "Initialize `dist = [float('inf')] * n` with `dist[src] = 0`.",
      "Repeat `k + 1` times: `nxt = dist[:]`; for `u, v, w` in `flights`, if `dist[u] + w < nxt[v]`, update `nxt[v] = dist[u] + w`; set `dist = nxt`.",
      "Return `-1` if `dist[dst] == float('inf')` else `int(dist[dst])`.",
    ],
    relatedProblemIds: [177, 179],
    resources: [],
  },
  {
    id: 179,
    slug: "path-with-minimum-effort",
    title: "Path With Minimum Effort",
    phaseOrder: 18,
    orderInPhase: 9,
    url: "https://leetcode.com/problems/path-with-minimum-effort/",
    difficulty: "Medium",
    isPremium: false,
    pattern: "Grid Dijkstra (Minimax)",
    subPattern: "Bottleneck Shortest Path",
    optimalTime: "O(m * n * log(m * n))",
    optimalSpace: "O(m * n)",
    hints: [
      "Path cost is `max(effort_so_far, abs(heights[nr][nc] - heights[r][c]))` instead of a sum.",
      "Because `max` is monotonically non-decreasing, Dijkstra's first pop of `(rows-1, cols-1)` is guaranteed optimal.",
    ],
    keyInsight:
      "Dijkstra generalizes from additive path sums to any monotonic path cost function, including minimax height differences.",
    approachSteps: [
      "Initialize `effort = [[float('inf')] * cols for _ in range(rows)]` with `effort[0][0] = 0`.",
      "Push `(0, 0, 0)` onto min-heap.",
      "Pop `(e, r, c)`; if `(r, c) == (rows - 1, cols - 1)`, return `e`; skip if `e > effort[r][c]`.",
      "For each 4-neighbor `(nr, nc)`, compute `ne = max(e, abs(heights[nr][nc] - heights[r][c]))`; if `ne < effort[nr][nc]`, update and push.",
    ],
    relatedProblemIds: [180, 177, 163],
    resources: [],
  },
  {
    id: 180,
    slug: "swim-in-rising-water",
    title: "Swim in Rising Water",
    phaseOrder: 18,
    orderInPhase: 10,
    url: "https://leetcode.com/problems/swim-in-rising-water/",
    difficulty: "Hard",
    isPremium: false,
    pattern: "Grid Dijkstra / Union-Find",
    subPattern: "Minimax Grid Threshold",
    optimalTime: "O(n^2 log n)",
    optimalSpace: "O(n^2)",
    hints: [
      "The minimum time `t` equals the minimum possible value of `max(grid[r][c])` along any path from `(0, 0)` to `(n-1, n-1)`.",
      "Use Dijkstra starting at `(grid[0][0], 0, 0)` with transition `max(t, grid[nr][nc])`.",
    ],
    keyInsight:
      "Minimizing the maximum elevation along a path from top-left to bottom-right is an exact minimax Dijkstra problem on an `n x n` grid.",
    approachSteps: [
      "Initialize `visited = {(0, 0)}` and `heap = [(grid[0][0], 0, 0)]`.",
      "Pop `(t, r, c)` from min-heap; if `(r, c) == (n - 1, n - 1)`, return `t`.",
      "For each 4-neighbor `(nr, nc)` not in `visited`: add to `visited` and push `(max(t, grid[nr][nc]), nr, nc)`.",
    ],
    relatedProblemIds: [179, 177],
    resources: [],
  },
];
