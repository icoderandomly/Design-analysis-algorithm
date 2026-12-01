import type { AdjacencyGraph, Parcel } from "../algorithms/planner.ts";

export interface NodeCoordinate {
  x: number;
  y: number;
}

export interface DatasetPreset {
  id: "capstone" | "urban" | "regional" | "metro";
  label: string;
  badge: string;
  description: string;
  defaultCapacity: number;
  parcels: Parcel[];
  graph: AdjacencyGraph;
  coordinates: Record<string, NodeCoordinate>;
}

export interface PythonBenchmarkRow {
  parcels: number;
  mergeSortMs: number;
  knapsackMs: number;
}

// Exact baseline from capstone/benchmark_results.csv (in milliseconds)
export const PYTHON_BASELINE_BENCHMARKS: PythonBenchmarkRow[] = [
  { parcels: 6, mergeSortMs: 0.015523, knapsackMs: 0.02122 },
  { parcels: 12, mergeSortMs: 0.014235, knapsackMs: 0.026538 },
  { parcels: 24, mergeSortMs: 0.028111, knapsackMs: 0.045986 },
  { parcels: 48, mergeSortMs: 0.086273, knapsackMs: 0.089169 },
];

// Exact sample parcels from capstone/data/parcels.csv
export const CAPSTONE_PARCELS: Parcel[] = [
  { id: "P101", destination: "North Point", weight: 5, priority: 9, deadline: 2 },
  { id: "P102", destination: "Lake View", weight: 4, priority: 7, deadline: 1 },
  { id: "P103", destination: "Green Park", weight: 8, priority: 10, deadline: 3 },
  { id: "P104", destination: "City Centre", weight: 3, priority: 6, deadline: 2 },
  { id: "P105", destination: "Hill Road", weight: 6, priority: 8, deadline: 4 },
  { id: "P106", destination: "West End", weight: 2, priority: 5, deadline: 1 },
];

// Exact graph from capstone/data/delivery_graph.json
export const CAPSTONE_GRAPH: AdjacencyGraph = {
  Depot: {
    "North Point": 4,
    "Lake View": 6,
    "Green Park": 7,
    "City Centre": 5,
    "Hill Road": 9,
    "West End": 8,
  },
  "North Point": {
    Depot: 4,
    "Lake View": 3,
    "Green Park": 6,
    "City Centre": 5,
    "Hill Road": 10,
    "West End": 7,
  },
  "Lake View": {
    Depot: 6,
    "North Point": 3,
    "Green Park": 4,
    "City Centre": 4,
    "Hill Road": 7,
    "West End": 6,
  },
  "Green Park": {
    Depot: 7,
    "North Point": 6,
    "Lake View": 4,
    "City Centre": 3,
    "Hill Road": 5,
    "West End": 8,
  },
  "City Centre": {
    Depot: 5,
    "North Point": 5,
    "Lake View": 4,
    "Green Park": 3,
    "Hill Road": 4,
    "West End": 5,
  },
  "Hill Road": {
    Depot: 9,
    "North Point": 10,
    "Lake View": 7,
    "Green Park": 5,
    "City Centre": 4,
    "West End": 3,
  },
  "West End": {
    Depot: 8,
    "North Point": 7,
    "Lake View": 6,
    "Green Park": 8,
    "City Centre": 5,
    "Hill Road": 3,
  },
};

export const CAPSTONE_COORDS: Record<string, NodeCoordinate> = {
  Depot: { x: 10, y: 50 },
  "North Point": { x: 29, y: 15 },
  "Lake View": { x: 61, y: 13 },
  "Green Park": { x: 89, y: 35 },
  "City Centre": { x: 51, y: 50 },
  "Hill Road": { x: 84, y: 84 },
  "West End": { x: 28, y: 85 },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HUB_NAMES = [
  "North Point",
  "Lake View",
  "Green Park",
  "City Centre",
  "Hill Road",
  "West End",
  "Harbor Gate",
  "River Bend",
  "Old Town",
  "South Yard",
  "East Ridge",
  "Oakwood",
  "Metro Plaza",
  "Civic Square",
  "Pine Crest",
  "Canal Dock",
  "Bridgewater",
  "Sunridge",
  "Parkside",
  "Maple Cross",
  "Crossroads",
  "Ironworks",
  "Midtown",
  "Station Yard",
  "Highland",
  "Beacon Hill",
  "Redwood",
  "Stonebridge",
  "Bayfront",
  "Millbrook",
  "Cedar Point",
  "Fairview",
  "Prospect",
  "Eastgate",
  "Westfield",
  "Docklands",
  "Silverline",
  "Glenwood",
  "Summit",
  "Kensington",
  "Brighton",
  "Riverside",
  "Ashford",
  "Meadowbrook",
  "Elmhurst",
  "Brookline",
  "Portside",
  "Linden",
  "Vanguard",
];

function generateSyntheticDataset(
  id: "urban" | "regional" | "metro",
  label: string,
  badge: string,
  description: string,
  parcelCount: number,
  hubCount: number,
  defaultCapacity: number,
  seed: number
): DatasetPreset {
  const rand = mulberry32(seed);
  const nodeNames = ["Depot"];
  for (let i = 0; i < hubCount - 1; i += 1) {
    nodeNames.push(HUB_NAMES[i] ?? `Zone ${i + 1}`);
  }

  const coordinates: Record<string, NodeCoordinate> = {
    Depot: { x: 50, y: 50 },
  };
  const nonDepot = nodeNames.slice(1);
  nonDepot.forEach((name, idx) => {
    const ring = idx < 10 ? 0 : idx < 26 ? 1 : 2;
    const ringRadius = ring === 0 ? 22 : ring === 1 ? 35 : 44;
    const countInRing =
      ring === 0
        ? Math.min(10, nonDepot.length)
        : ring === 1
          ? Math.min(16, nonDepot.length - 10)
          : Math.max(1, nonDepot.length - 26);
    const posInRing = ring === 0 ? idx : ring === 1 ? idx - 10 : idx - 26;
    const angle = (posInRing / countInRing) * Math.PI * 2 + ring * 0.35;
    const jitterR = (rand() - 0.5) * 4;
    const x = Math.max(7, Math.min(93, 50 + (ringRadius + jitterR) * Math.cos(angle)));
    const y = Math.max(9, Math.min(91, 50 + (ringRadius + jitterR) * Math.sin(angle)));
    coordinates[name] = { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const graph: AdjacencyGraph = {};
  for (const name of nodeNames) {
    graph[name] = {};
  }

  const connect = (u: string, v: string) => {
    const dx = coordinates[u].x - coordinates[v].x;
    const dy = coordinates[u].y - coordinates[v].y;
    const dist = Math.max(2, Math.round(Math.hypot(dx, dy) * 0.25));
    graph[u][v] = dist;
    graph[v][u] = dist;
  };

  // Connect each node to its 3-4 nearest neighbors + Depot backbone to ensure connectivity
  for (let i = 0; i < nodeNames.length; i += 1) {
    const u = nodeNames[i];
    const others = nodeNames
      .filter((v) => v !== u)
      .sort((a, b) => {
        const da = Math.hypot(
          coordinates[u].x - coordinates[a].x,
          coordinates[u].y - coordinates[a].y
        );
        const db = Math.hypot(
          coordinates[u].x - coordinates[b].x,
          coordinates[u].y - coordinates[b].y
        );
        return da - db;
      });
    const degree = u === "Depot" ? Math.min(5, others.length) : Math.min(3, others.length);
    for (let k = 0; k < degree; k += 1) {
      connect(u, others[k]);
    }
  }
  // Ensure global connectivity via chain
  for (let i = 0; i < nodeNames.length - 1; i += 1) {
    if (!(nodeNames[i + 1] in graph[nodeNames[i]])) {
      connect(nodeNames[i], nodeNames[i + 1]);
    }
  }

  const parcels: Parcel[] = [];
  for (let i = 0; i < parcelCount; i += 1) {
    const dest = nonDepot[Math.floor(rand() * nonDepot.length)];
    parcels.push({
      id: `P${201 + i}`,
      destination: dest,
      weight: 2 + Math.floor(rand() * 9),
      priority: 4 + Math.floor(rand() * 12),
      deadline: 1 + Math.floor(rand() * 6),
    });
  }

  return {
    id,
    label,
    badge,
    description,
    defaultCapacity,
    parcels,
    graph,
    coordinates,
  };
}

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    id: "capstone",
    label: "Capstone Sample (6 parcels, 7 hubs, 18 kg)",
    badge: "ETCCDA302 DEFAULT",
    description:
      "Exact parcel manifest and road graph from capstone/data/parcels.csv & delivery_graph.json.",
    defaultCapacity: 18,
    parcels: CAPSTONE_PARCELS,
    graph: CAPSTONE_GRAPH,
    coordinates: CAPSTONE_COORDS,
  },
  generateSyntheticDataset(
    "urban",
    "Urban Batch (24 parcels, 15 hubs, 45 kg)",
    "SCALE · 24",
    "Mid-sized city dispatch matching the 24-parcel benchmark step.",
    24,
    15,
    45,
    4021
  ),
  generateSyntheticDataset(
    "regional",
    "Regional Hub (48 parcels, 25 hubs, 80 kg)",
    "SCALE · 48",
    "Matches the 48-parcel upper benchmark sweep in main.py.",
    48,
    25,
    80,
    8842
  ),
  generateSyntheticDataset(
    "metro",
    "Metro Stress (200 parcels, 50 hubs, 140 kg)",
    "STRESS · 200",
    "High-density workload for testing DP scaling and route topology.",
    200,
    50,
    140,
    9917
  ),
];

export function cloneParcels(parcels: Parcel[]): Parcel[] {
  return parcels.map((p) => ({ ...p }));
}
