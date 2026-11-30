# Project Report: Mini-Courier Planner

**Student:** Harsh Singh  
**Roll No.:** 2501730400  
**Course:** Design & Analysis of Algorithms (ETCCDA302)

## Objective
Build a Python prototype that combines sorting, dynamic programming, shortest-path graph processing, and an approximation technique for courier planning.

## Input design
The parcel dataset stores an ID, destination, weight, priority, and deadline. The road network is stored as an adjacency list in JSON; each edge stores a distance in kilometres.

## Implementation
- Merge Sort orders parcels by priority and deadline.
- 0/1 Knapsack uses dynamic programming to maximize total priority without exceeding the vehicle's weight capacity.
- Dijkstra computes shortest paths over the weighted graph.
- Nearest Neighbor chooses the next closest unvisited location to produce an approximate TSP route.
- `time.perf_counter()` measures execution time for the main algorithmic components.

## Testing
The included unit tests check parcel ordering, the knapsack capacity/value, a known shortest path, and route closure. Run them with:
`python -m unittest discover -s tests -v`

The benchmark file records timing for parcel-list sizes 6, 12, 24, and 48. Very small runtimes can vary between machines, so the chart is intended to show the measurement method rather than establish a universal performance result.

## Results and limitations
The sample data demonstrates all required algorithmic components. The Nearest Neighbor route is an approximation and may not be globally optimal. The packing and routing stages are kept separate in this prototype; a more complete version would route only the destinations of selected parcels and could use a priority queue for Dijkstra.

## Conclusion
The project demonstrates how multiple algorithmic techniques can be combined in one application. It also provides runtime measurements and test cases to support the demonstration.
