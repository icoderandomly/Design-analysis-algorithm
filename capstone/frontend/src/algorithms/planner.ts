export interface Parcel {
  id: string;
  destination: string;
  weight: number;
  priority: number;
  deadline: number;
}

export type AdjacencyGraph = Record<string, Record<string, number>>;

export interface RouteLeg {
  from: string;
  to: string;
  distance: number;
  path: string[];
  deliveredParcelIds: string[];
}

export interface TracebackStep {
  i: number;
  cap: number;
  taken: boolean;
  parcelId: string | null;
}

export interface KnapsackResult {
  selected: Parcel[];
  selectedIds: Set<string>;
  maxPriority: number;
  totalWeight: number;
  dpTable: number[][];
  traceback: TracebackStep[];
  tracebackSet: Set<string>;
}

export interface GreedyBaseline {
  label: string;
  selectedIds: string[];
  totalWeight: number;
  totalPriority: number;
}

export interface RouteResult {
  route: string[];
  totalDistance: number;
  legs: RouteLeg[];
  distancesFromStart: Record<string, number>;
  pathsFromStart: Record<string, string[]>;
}

export interface PlannerOutput {
  sortedParcels: Parcel[];
  knapsack: KnapsackResult;
  greedyByPriority: GreedyBaseline;
  greedyByRatio: GreedyBaseline;
  routeResult: RouteResult;
  timingsMs: {
    mergeSort: number;
    knapsack: number;
    routing: number;
    total: number;
  };
}

/**
 * Merge Sort (Divide & Conquer):
 * Sort parcels by highest priority first, then earliest deadline.
 * Matches `merge_sort_parcels` in capstone/main.py.
 */
export function mergeSortParcels(parcels: Parcel[]): Parcel[] {
  if (parcels.length <= 1) {
    return parcels.slice();
  }
  const mid = Math.floor(parcels.length / 2);
  const left = mergeSortParcels(parcels.slice(0, mid));
  const right = mergeSortParcels(parcels.slice(mid));
  return merge(left, right);
}

function merge(left: Parcel[], right: Parcel[]): Parcel[] {
  const result: Parcel[] = [];
  let i = 0;
  let j = 0;

  while (i < left.length && j < right.length) {
    const a = left[i];
    const b = right[j];
    const takeLeft =
      a.priority > b.priority ||
      (a.priority === b.priority && a.deadline <= b.deadline);

    if (takeLeft) {
      result.push(a);
      i += 1;
    } else {
      result.push(b);
      j += 1;
    }
  }

  while (i < left.length) {
    result.push(left[i]);
    i += 1;
  }
  while (j < right.length) {
    result.push(right[j]);
    j += 1;
  }
  return result;
}

/**
 * 0/1 Knapsack Dynamic Programming:
 * Maximizes total priority value without exceeding vehicle weight capacity.
 * Matches `choose_parcels` in capstone/main.py.
 */
export function chooseParcels(
  parcels: Parcel[],
  capacity: number
): KnapsackResult {
  const safeCap = Math.max(0, Math.floor(capacity));
  const n = parcels.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(safeCap + 1).fill(0)
  );

  for (let i = 1; i <= n; i += 1) {
    const weight = parcels[i - 1].weight;
    const value = parcels[i - 1].priority;
    for (let cap = 0; cap <= safeCap; cap += 1) {
      dp[i][cap] = dp[i - 1][cap];
      if (weight <= cap) {
        const candidate = value + dp[i - 1][cap - weight];
        if (candidate > dp[i][cap]) {
          dp[i][cap] = candidate;
        }
      }
    }
  }

  const selected: Parcel[] = [];
  const traceback: TracebackStep[] = [];
  const tracebackSet = new Set<string>();
  let cap = safeCap;

  for (let i = n; i >= 1; i -= 1) {
    const parcel = parcels[i - 1];
    const taken = dp[i][cap] !== dp[i - 1][cap];
    traceback.push({ i, cap, taken, parcelId: parcel.id });
    tracebackSet.add(`${i}:${cap}`);
    if (taken) {
      selected.push(parcel);
      cap -= parcel.weight;
    }
  }
  tracebackSet.add(`0:${cap}`);
  traceback.push({ i: 0, cap, taken: false, parcelId: null });
  selected.reverse();
  traceback.reverse();

  return {
    selected,
    selectedIds: new Set(selected.map((p) => p.id)),
    maxPriority: dp[n][safeCap],
    totalWeight: selected.reduce((sum, p) => sum + p.weight, 0),
    dpTable: dp,
    traceback,
    tracebackSet,
  };
}

export function computeGreedyBaselines(
  parcels: Parcel[],
  capacity: number
): { byPriority: GreedyBaseline; byRatio: GreedyBaseline } {
  const safeCap = Math.max(0, Math.floor(capacity));

  const runGreedy = (label: string, ordered: Parcel[]): GreedyBaseline => {
    let remaining = safeCap;
    const chosen: string[] = [];
    let totalPriority = 0;
    for (const p of ordered) {
      if (p.weight <= remaining) {
        chosen.push(p.id);
        remaining -= p.weight;
        totalPriority += p.priority;
      }
    }
    return {
      label,
      selectedIds: chosen,
      totalWeight: safeCap - remaining,
      totalPriority,
    };
  };

  const prioritySorted = mergeSortParcels(parcels);
  const ratioSorted = parcels
    .slice()
    .sort((a, b) => b.priority / b.weight - a.priority / a.weight);

  return {
    byPriority: runGreedy("Greedy (Highest Priority)", prioritySorted),
    byRatio: runGreedy("Greedy (Priority / Weight)", ratioSorted),
  };
}

/**
 * Dijkstra's Shortest Path Algorithm:
 * Matches `dijkstra` in capstone/main.py (unvisited set scan).
 */
export function dijkstra(
  graph: AdjacencyGraph,
  start: string
): { distances: Record<string, number>; previous: Record<string, string | null> } {
  const distances: Record<string, number> = {};
  const previous: Record<string, string | null> = {};
  const unvisited = new Set<string>();

  for (const node of Object.keys(graph)) {
    distances[node] = Number.POSITIVE_INFINITY;
    previous[node] = null;
    unvisited.add(node);
  }
  if (!(start in graph)) {
    return { distances, previous };
  }
  distances[start] = 0;

  while (unvisited.size > 0) {
    let current: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const node of unvisited) {
      if (distances[node] < bestDist) {
        bestDist = distances[node];
        current = node;
      }
    }
    if (current === null || bestDist === Number.POSITIVE_INFINITY) {
      break;
    }
    unvisited.delete(current);

    const neighbors = graph[current] ?? {};
    for (const [neighbor, cost] of Object.entries(neighbors)) {
      const candidate = distances[current] + cost;
      if (candidate < distances[neighbor]) {
        distances[neighbor] = candidate;
        previous[neighbor] = current;
      }
    }
  }

  return { distances, previous };
}

export function reconstructPath(
  previous: Record<string, string | null>,
  destination: string
): string[] {
  const path: string[] = [];
  let current: string | null = destination;
  while (current !== null && current !== undefined) {
    path.push(current);
    current = previous[current] ?? null;
  }
  return path.reverse();
}

/**
 * Nearest Neighbor TSP Heuristic over Dijkstra shortest-path legs.
 * Supports `full` mode (all graph nodes, matching main.py) or `selected` mode (packed stops only).
 */
export function nearestNeighborRoute(
  graph: AdjacencyGraph,
  start = "Depot",
  selectedParcels: Parcel[] = [],
  mode: "full" | "selected" = "full"
): RouteResult {
  const nodes = Object.keys(graph);
  const { distances: distancesFromStart, previous: prevFromStart } = dijkstra(
    graph,
    start
  );
  const pathsFromStart: Record<string, string[]> = {};
  for (const node of nodes) {
    pathsFromStart[node] =
      distancesFromStart[node] < Number.POSITIVE_INFINITY
        ? reconstructPath(prevFromStart, node)
        : [];
  }

  const parcelsByDest = new Map<string, string[]>();
  for (const p of selectedParcels) {
    const arr = parcelsByDest.get(p.destination) ?? [];
    arr.push(p.id);
    parcelsByDest.set(p.destination, arr);
  }

  const targetNodes =
    mode === "selected"
      ? nodes.filter((n) => n !== start && parcelsByDest.has(n))
      : nodes.filter((n) => n !== start);

  const unvisited = new Set<string>(targetNodes);
  const route: string[] = [start];
  const legs: RouteLeg[] = [];
  let totalDistance = 0;
  let current = start;

  while (unvisited.size > 0) {
    const { distances, previous } = dijkstra(graph, current);
    let nextNode: string | null = null;
    let legDist = Number.POSITIVE_INFINITY;

    for (const candidate of unvisited) {
      if (distances[candidate] < legDist) {
        legDist = distances[candidate];
        nextNode = candidate;
      }
    }

    if (nextNode === null || legDist === Number.POSITIVE_INFINITY) {
      throw new Error(`No route from ${current} to remaining unvisited stops`);
    }

    const legPath = reconstructPath(previous, nextNode);
    legs.push({
      from: current,
      to: nextNode,
      distance: legDist,
      path: legPath,
      deliveredParcelIds: parcelsByDest.get(nextNode) ?? [],
    });
    totalDistance += legDist;
    route.push(nextNode);
    unvisited.delete(nextNode);
    current = nextNode;
  }

  if (nodes.length > 1 && route.length > 1) {
    const { distances, previous } = dijkstra(graph, current);
    if (distances[start] !== Number.POSITIVE_INFINITY) {
      legs.push({
        from: current,
        to: start,
        distance: distances[start],
        path: reconstructPath(previous, start),
        deliveredParcelIds: [],
      });
      totalDistance += distances[start];
      route.push(start);
    }
  }

  return {
    route,
    totalDistance,
    legs,
    distancesFromStart,
    pathsFromStart,
  };
}

export function runPlannerPipeline(
  parcels: Parcel[],
  graph: AdjacencyGraph,
  capacity: number,
  routeMode: "full" | "selected" = "full"
): PlannerOutput {
  const t0 = performance.now();
  const sortedParcels = mergeSortParcels(parcels);
  const t1 = performance.now();

  const knapsack = chooseParcels(sortedParcels, capacity);
  const t2 = performance.now();

  const { byPriority, byRatio } = computeGreedyBaselines(sortedParcels, capacity);
  const routeResult = nearestNeighborRoute(
    graph,
    "Depot",
    knapsack.selected,
    routeMode
  );
  const t3 = performance.now();

  return {
    sortedParcels,
    knapsack,
    greedyByPriority: byPriority,
    greedyByRatio: byRatio,
    routeResult,
    timingsMs: {
      mergeSort: t1 - t0,
      knapsack: t2 - t1,
      routing: t3 - t2,
      total: t3 - t0,
    },
  };
}
