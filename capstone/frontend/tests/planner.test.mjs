import test from "node:test";
import assert from "node:assert/strict";
import {
  mergeSortParcels,
  chooseParcels,
  dijkstra,
  reconstructPath,
  nearestNeighborRoute,
  runPlannerPipeline,
} from "../src/algorithms/planner.ts";
import {
  CAPSTONE_PARCELS,
  CAPSTONE_GRAPH,
} from "../src/data/datasets.ts";

test("Merge Sort matches capstone/main.py priority-desc, deadline-asc order", () => {
  const sorted = mergeSortParcels(CAPSTONE_PARCELS);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ["P103", "P101", "P105", "P102", "P104", "P106"]
  );
});

test("0/1 Knapsack DP matches capstone/main.py optimal value 30 at capacity 18", () => {
  const sorted = mergeSortParcels(CAPSTONE_PARCELS);
  const res = chooseParcels(sorted, 18);
  assert.equal(res.maxPriority, 30);
  assert.equal(res.totalWeight, 18);
  assert.deepEqual(
    res.selected.map((p) => p.id),
    ["P101", "P105", "P102", "P104"]
  );
});

test("Dijkstra finds shortest path matching tests/test_algorithms.py", () => {
  const graph = {
    A: { B: 2, C: 8 },
    B: { A: 2, C: 3 },
    C: { A: 8, B: 3 },
  };
  const { distances, previous } = dijkstra(graph, "A");
  assert.equal(distances.C, 5);
  assert.deepEqual(reconstructPath(previous, "C"), ["A", "B", "C"]);
});

test("Full pipeline matches capstone/main.py 29 km tour on sample dataset", () => {
  const out = runPlannerPipeline(CAPSTONE_PARCELS, CAPSTONE_GRAPH, 18, "full");
  assert.equal(out.routeResult.totalDistance, 29);
  assert.deepEqual(out.routeResult.route, [
    "Depot",
    "North Point",
    "Lake View",
    "Green Park",
    "City Centre",
    "Hill Road",
    "West End",
    "Depot",
  ]);
});

test("Selected-only route mode visits only Knapsack-selected parcel hubs", () => {
  const out = runPlannerPipeline(CAPSTONE_PARCELS, CAPSTONE_GRAPH, 18, "selected");
  assert.equal(out.routeResult.route[0], "Depot");
  assert.equal(out.routeResult.route[out.routeResult.route.length - 1], "Depot");
  assert.ok(!out.routeResult.route.includes("Green Park"));
  assert.ok(!out.routeResult.route.includes("West End"));
});
