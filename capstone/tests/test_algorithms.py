import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import merge_sort_parcels, choose_parcels, dijkstra, reconstruct_path, nearest_neighbor_route


class PlannerTests(unittest.TestCase):
    def setUp(self):
        self.parcels = [
            {"id": "A", "weight": 4, "priority": 5, "deadline": 3},
            {"id": "B", "weight": 2, "priority": 8, "deadline": 1},
            {"id": "C", "weight": 3, "priority": 7, "deadline": 2},
        ]

    def test_merge_sort_order(self):
        result = merge_sort_parcels(self.parcels)
        self.assertEqual([p["id"] for p in result], ["B", "C", "A"])

    def test_knapsack_capacity(self):
        selected, value = choose_parcels(self.parcels, 5)
        self.assertLessEqual(sum(p["weight"] for p in selected), 5)
        self.assertEqual(value, 15)

    def test_dijkstra_path(self):
        graph = {"A": {"B": 2, "C": 8}, "B": {"A": 2, "C": 3}, "C": {"A": 8, "B": 3}}
        distances, previous = dijkstra(graph, "A")
        self.assertEqual(distances["C"], 5)
        self.assertEqual(reconstruct_path(previous, "C"), ["A", "B", "C"])

    def test_nearest_neighbor_returns_to_start(self):
        graph = {"Depot": {"A": 2, "B": 5}, "A": {"Depot": 2, "B": 1}, "B": {"Depot": 5, "A": 1}}
        route, distance, legs = nearest_neighbor_route(graph, "Depot")
        self.assertEqual(route[0], "Depot")
        self.assertEqual(route[-1], "Depot")
        self.assertGreater(distance, 0)


if __name__ == "__main__":
    unittest.main()
