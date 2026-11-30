"""
Mini-Courier Planner
Name: Harsh Singh
Roll No.: 2501730400
Course: Design & Analysis of Algorithms (ETCCDA302)

Run:
    python main.py
    python main.py --data data/parcels.csv --capacity 18
    python main.py --benchmark
"""

import argparse
import csv
import json
import time
from pathlib import Path


def merge_sort_parcels(parcels):
    """Sort parcels by priority (high first), then deadline (early first)."""
    if len(parcels) <= 1:
        return parcels[:]

    mid = len(parcels) // 2
    left = merge_sort_parcels(parcels[:mid])
    right = merge_sort_parcels(parcels[mid:])
    return merge(left, right)


def merge(left, right):
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        left_key = (-left[i]["priority"], left[i]["deadline"])
        right_key = (-right[j]["priority"], right[j]["deadline"])
        if left_key <= right_key:
            result.append(left[i])
            i += 1
        else:
            result.append(right[j])
            j += 1
    result.extend(left[i:])
    result.extend(right[j:])
    return result


def choose_parcels(parcels, capacity):
    """
    0/1 knapsack dynamic programming.
    Parcel weight is its package weight; value is its delivery priority.
    Returns chosen parcels and maximum total priority.
    """
    n = len(parcels)
    dp = [[0] * (capacity + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        weight = parcels[i - 1]["weight"]
        value = parcels[i - 1]["priority"]
        for cap in range(capacity + 1):
            dp[i][cap] = dp[i - 1][cap]
            if weight <= cap:
                candidate = value + dp[i - 1][cap - weight]
                dp[i][cap] = max(dp[i][cap], candidate)

    selected = []
    cap = capacity
    for i in range(n, 0, -1):
        if dp[i][cap] != dp[i - 1][cap]:
            selected.append(parcels[i - 1])
            cap -= parcels[i - 1]["weight"]

    selected.reverse()
    return selected, dp[n][capacity]


def dijkstra(graph, start):
    """Return shortest distances and previous-node map from start."""
    distances = {node: float("inf") for node in graph}
    previous = {node: None for node in graph}
    distances[start] = 0
    unvisited = set(graph)

    while unvisited:
        current = min(unvisited, key=lambda node: distances[node])
        if distances[current] == float("inf"):
            break
        unvisited.remove(current)

        for neighbor, cost in graph[current].items():
            new_distance = distances[current] + cost
            if new_distance < distances[neighbor]:
                distances[neighbor] = new_distance
                previous[neighbor] = current

    return distances, previous


def reconstruct_path(previous, destination):
    path = []
    current = destination
    while current is not None:
        path.append(current)
        current = previous[current]
    return list(reversed(path))


def nearest_neighbor_route(graph, start):
    """
    TSP approximation: repeatedly visit the nearest unvisited node.
    Edge weights are obtained from Dijkstra shortest-path distances.
    """
    nodes = list(graph)
    unvisited = set(nodes)
    unvisited.discard(start)
    route = [start]
    total_distance = 0
    current = start
    legs = []

    while unvisited:
        distances, previous = dijkstra(graph, current)
        next_node = min(unvisited, key=lambda node: distances[node])
        leg_distance = distances[next_node]
        leg_path = reconstruct_path(previous, next_node)
        if leg_distance == float("inf"):
            raise ValueError(f"No route from {current} to {next_node}")
        legs.append({"from": current, "to": next_node,
                     "distance": leg_distance, "path": leg_path})
        total_distance += leg_distance
        route.append(next_node)
        unvisited.remove(next_node)
        current = next_node

    # Return to the depot to complete the tour.
    distances, previous = dijkstra(graph, current)
    if distances[start] != float("inf"):
        return_path = reconstruct_path(previous, start)
        legs.append({"from": current, "to": start,
                     "distance": distances[start], "path": return_path})
        total_distance += distances[start]
        route.append(start)

    return route, total_distance, legs


def load_parcels(file_path):
    with open(file_path, newline="", encoding="utf-8") as file:
        rows = csv.DictReader(file)
        parcels = []
        for row in rows:
            parcels.append({
                "id": row["id"],
                "destination": row["destination"],
                "weight": int(row["weight"]),
                "priority": int(row["priority"]),
                "deadline": int(row["deadline"])
            })
    return parcels


def load_graph(file_path):
    with open(file_path, encoding="utf-8") as file:
        raw = json.load(file)
    graph = {node: {} for node in raw}
    for node, neighbors in raw.items():
        for neighbor, distance in neighbors.items():
            graph[node][neighbor] = float(distance)
    return graph


def run_planner(data_dir, capacity):
    parcels = load_parcels(data_dir / "parcels.csv")
    graph = load_graph(data_dir / "delivery_graph.json")

    start = time.perf_counter()
    sorted_parcels = merge_sort_parcels(parcels)
    sorting_time = time.perf_counter() - start

    start = time.perf_counter()
    selected, total_priority = choose_parcels(sorted_parcels, capacity)
    packing_time = time.perf_counter() - start

    start = time.perf_counter()
    route, route_distance, legs = nearest_neighbor_route(graph, "Depot")
    routing_time = time.perf_counter() - start

    print("\nMINI-COURIER PLANNER")
    print("=" * 52)
    print("\n1. Parcels sorted by priority and deadline")
    for parcel in sorted_parcels:
        print(f'{parcel["id"]:>4} | {parcel["destination"]:<12} | '
              f'weight={parcel["weight"]:<2} | priority={parcel["priority"]:<2} | '
              f'deadline={parcel["deadline"]}')
    print("\n2. Packing plan")
    for parcel in selected:
        print(f'  {parcel["id"]} -> {parcel["destination"]} '
              f'({parcel["weight"]} kg, priority {parcel["priority"]})')
    print(f"Total packed weight: {sum(p['weight'] for p in selected)} / {capacity} kg")
    print(f"Total priority value: {total_priority}")

    print("\n3. Delivery route (nearest-neighbor approximation)")
    print(" -> ".join(route))
    for leg in legs:
        print(f'  {leg["from"]} to {leg["to"]}: {leg["distance"]:g} km '
              f'via {" -> ".join(leg["path"])}')
    print(f"Total route distance: {route_distance:g} km")

    print("\n4. Runtime")
    print(f"Merge sort:       {sorting_time:.6f} seconds")
    print(f"Knapsack DP:      {packing_time:.6f} seconds")
    print(f"Route planning:   {routing_time:.6f} seconds")

    return {
        "sorted": sorted_parcels,
        "selected": selected,
        "priority": total_priority,
        "route": route,
        "distance": route_distance,
        "times": {"merge_sort": sorting_time, "knapsack": packing_time,
                  "route_planning": routing_time}
    }


def benchmark(data_dir):
    """Compare sorting and knapsack timings for increasing parcel counts."""
    parcels = load_parcels(data_dir / "parcels.csv")
    sizes = [len(parcels), len(parcels) * 2, len(parcels) * 4, len(parcels) * 8]
    results = []
    for size in sizes:
        sample = (parcels * ((size // len(parcels)) + 1))[:size]
        start = time.perf_counter()
        merge_sort_parcels(sample)
        sort_time = time.perf_counter() - start

        capacity = 18
        start = time.perf_counter()
        choose_parcels(sample, capacity)
        dp_time = time.perf_counter() - start
        results.append({"parcels": size, "merge_sort_seconds": sort_time,
                        "knapsack_seconds": dp_time})
    output = data_dir.parent / "benchmark_results.csv"
    with open(output, "w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=results[0].keys())
        writer.writeheader()
        writer.writerows(results)
    print(f"Benchmark results saved to: {output}")
    for row in results:
        print(row)


def main():
    parser = argparse.ArgumentParser(description="Mini-Courier Planner")
    parser.add_argument("--data", default="data",
                        help="Folder containing parcels.csv and delivery_graph.json")
    parser.add_argument("--capacity", type=int, default=18,
                        help="Maximum parcel weight for one trip (kg)")
    parser.add_argument("--benchmark", action="store_true",
                        help="Run timing comparison on larger parcel lists")
    args = parser.parse_args()
    data_dir = Path(args.data)

    if args.capacity < 0:
        parser.error("Capacity cannot be negative")
    if args.benchmark:
        benchmark(data_dir)
    else:
        run_planner(data_dir, args.capacity)


if __name__ == "__main__":
    main()
