import { useEffect, useMemo, useState } from "react";
import type { AdjacencyGraph, PlannerOutput } from "../algorithms/planner.ts";
import type { NodeCoordinate } from "../data/datasets.ts";

interface RouteGraphTabProps {
  graph: AdjacencyGraph;
  coordinates: Record<string, NodeCoordinate>;
  plannerOutput: PlannerOutput;
  routeMode: "full" | "selected";
}

export function RouteGraphTab({
  graph,
  coordinates,
  plannerOutput,
  routeMode,
}: RouteGraphTabProps) {
  const { route, totalDistance, legs, distancesFromStart, pathsFromStart } =
    plannerOutput.routeResult;

  const [activeLegIdx, setActiveLegIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectedNode, setInspectedNode] = useState<string>("Depot");

  useEffect(() => {
    setActiveLegIdx(null);
    setIsPlaying(false);
    setInspectedNode("Depot");
  }, [legs.length, routeMode]);

  useEffect(() => {
    if (!isPlaying || legs.length === 0) return;
    const timer = window.setInterval(() => {
      setActiveLegIdx((prev) => {
        if (prev === null) return 0;
        if (prev + 1 >= legs.length) {
          setIsPlaying(false);
          return null;
        }
        return prev + 1;
      });
    }, 850);
    return () => window.clearInterval(timer);
  }, [isPlaying, legs.length]);

  const nodes = Object.keys(graph);
  const packedDestinations = useMemo(
    () => new Set(plannerOutput.knapsack.selected.map((p) => p.destination)),
    [plannerOutput.knapsack.selected]
  );

  // Build unique undirected edge list
  const edges = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ u: string; v: string; cost: number }> = [];
    for (const u of nodes) {
      for (const [v, cost] of Object.entries(graph[u] ?? {})) {
        const key = u < v ? `${u}::${v}` : `${v}::${u}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({ u, v, cost });
        }
      }
    }
    return list;
  }, [graph, nodes]);

  // Active edges across all legs or focused leg
  const activeEdgeKeys = useMemo(() => {
    const map = new Map<string, { order: number; focused: boolean }>();
    legs.forEach((leg, idx) => {
      const isFocused = activeLegIdx === null || activeLegIdx === idx;
      for (let k = 0; k < leg.path.length - 1; k += 1) {
        const a = leg.path[k];
        const b = leg.path[k + 1];
        const key = `${a}->${b}`;
        map.set(key, { order: idx + 1, focused: isFocused });
      }
    });
    return map;
  }, [legs, activeLegIdx]);

  // Stop visit numbers (1..k)
  const stopOrder = useMemo(() => {
    const map = new Map<string, number>();
    route.forEach((node, idx) => {
      if (idx > 0 && idx < route.length - 1 && !map.has(node)) {
        map.set(node, idx);
      }
    });
    return map;
  }, [route]);

  const toSvg = (name: string) => {
    const coord = coordinates[name] ?? { x: 50, y: 50 };
    return {
      cx: 48 + (coord.x / 100) * 544,
      cy: 34 + (coord.y / 100) * 352,
    };
  };

  const denseGraph = nodes.length > 18;
  const inspectedParcels = plannerOutput.knapsack.selected.filter(
    (p) => p.destination === inspectedNode
  );

  return (
    <div className="two-col-graph">
      {/* Left: Interactive Topology SVG */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Road Network &amp; Delivery Tour Map</h2>
            <p className="panel-sub">
              {nodes.length} hubs ·{" "}
              {routeMode === "full"
                ? "Full network tour (matches main.py)"
                : "Selected-parcel stops only"}{" "}
              · Click any hub or leg to inspect shortest paths
            </p>
          </div>

          <div className="toolbar-inline">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setActiveLegIdx((prev) =>
                  prev === null ? 0 : prev > 0 ? prev - 1 : null
                );
              }}
              disabled={legs.length === 0}
            >
              Prev
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                } else {
                  setActiveLegIdx(0);
                  setIsPlaying(true);
                }
              }}
              disabled={legs.length === 0}
            >
              {isPlaying ? "Pause" : "Step Tour"}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setActiveLegIdx((prev) =>
                  prev === null ? 0 : prev + 1 < legs.length ? prev + 1 : null
                );
              }}
              disabled={legs.length === 0}
            >
              Next
            </button>
            {activeLegIdx !== null && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveLegIdx(null);
                }}
              >
                All Legs
              </button>
            )}
          </div>
        </div>

        <div className="legend-row" style={{ marginBottom: "10px" }}>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: "#c8431b" }} /> Depot
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: "#1f6b4b" }} /> Delivery Stop
          </span>
          <span className="legend-item">
            <span
              className="legend-dot"
              style={{ background: "#fcfbf8", border: "1.5px solid #5c574e" }}
            />{" "}
            Transit / Unvisited
          </span>
          <span className="legend-item">
            <span
              style={{
                width: "18px",
                height: "3px",
                background: "#d98a1a",
                display: "inline-block",
                borderRadius: "2px",
              }}
            />{" "}
            Active TSP Leg
          </span>
        </div>

        <div className="graph-canvas-wrap">
          <svg
            id="graphSvg"
            viewBox="0 0 640 420"
            className="graph-svg"
            role="img"
            aria-label="City road network and courier delivery tour"
          >
            <defs>
              <marker
                id="arrow-active"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 8 3.5, 0 7" fill="#c8431b" />
              </marker>
              <marker
                id="arrow-route"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3"
                orient="auto"
              >
                <polygon points="0 0, 7 3, 0 6" fill="#d98a1a" />
              </marker>
            </defs>

            {/* Base road network edges */}
            {edges.map(({ u, v }) => {
              const p1 = toSvg(u);
              const p2 = toSvg(v);
              return (
                <line
                  key={`${u}-${v}`}
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke="#dbd4c4"
                  strokeWidth={denseGraph ? 1 : 1.35}
                />
              );
            })}

            {/* Directed tour legs */}
            {legs.map((leg, legIdx) => {
              const isFocused = activeLegIdx === legIdx;
              const dimmed = activeLegIdx !== null && !isFocused;
              return leg.path.slice(0, -1).map((fromNode, stepIdx) => {
                const toNode = leg.path[stepIdx + 1];
                const p1 = toSvg(fromNode);
                const p2 = toSvg(toNode);
                const dx = p2.cx - p1.cx;
                const dy = p2.cy - p1.cy;
                const len = Math.hypot(dx, dy) || 1;
                const pad = denseGraph ? 11 : 18;
                const x1 = p1.cx + (dx / len) * pad;
                const y1 = p1.cy + (dy / len) * pad;
                const x2 = p2.cx - (dx / len) * pad;
                const y2 = p2.cy - (dy / len) * pad;
                return (
                  <line
                    key={`leg-${legIdx}-${stepIdx}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isFocused ? "#c8431b" : "#d98a1a"}
                    strokeWidth={isFocused ? 3.4 : 2.4}
                    strokeOpacity={dimmed ? 0.22 : 0.94}
                    markerEnd={isFocused ? "url(#arrow-active)" : "url(#arrow-route)"}
                  />
                );
              });
            })}

            {/* Distance pills rendered ABOVE lines for active legs & inspected node */}
            {!denseGraph &&
              edges.map(({ u, v, cost }) => {
                const fwd = activeEdgeKeys.get(`${u}->${v}`);
                const rev = activeEdgeKeys.get(`${v}->${u}`);
                const activeMeta = fwd ?? rev;
                const touchesInspected = u === inspectedNode || v === inspectedNode;
                if (!activeMeta && !touchesInspected) return null;

                const p1 = toSvg(u);
                const p2 = toSvg(v);
                // Place inspected-only pills closer to inspectedNode to avoid center clutter
                const t = activeMeta ? 0.48 : u === inspectedNode ? 0.32 : 0.68;
                const mx = p1.cx + (p2.cx - p1.cx) * t;
                const my = p1.cy + (p2.cy - p1.cy) * t;
                const isActive = Boolean(activeMeta?.focused);

                return (
                  <g key={`lbl-${u}-${v}`} style={{ pointerEvents: "none" }}>
                    <rect
                      x={mx - 10}
                      y={my - 8}
                      width={20}
                      height={16}
                      rx={3.5}
                      fill={isActive ? "#fff7eb" : "#faf8f2"}
                      stroke={isActive ? "#d98a1a" : "#d8d1c2"}
                      strokeWidth={isActive ? 1.1 : 0.9}
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isActive ? "700" : "500"}
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isActive ? "#9a5b08" : "#6f695e"}
                    >
                      {cost}
                    </text>
                  </g>
                );
              })}

            {/* Nodes */}
            {nodes.map((node) => {
              const { cx, cy } = toSvg(node);
              const isDepot = node === "Depot";
              const isVisited = stopOrder.has(node);
              const hasParcel = packedDestinations.has(node);
              const isInspected = inspectedNode === node;
              const orderNum = stopOrder.get(node);
              const r = isDepot ? (denseGraph ? 11 : 16) : denseGraph ? 8 : 13;

              let fill = "#fcfbf8";
              let stroke = "#5c574e";
              let textFill = "#161614";
              if (isDepot) {
                fill = "#c8431b";
                stroke = "#161614";
                textFill = "#ffffff";
              } else if (isVisited || hasParcel) {
                fill = "#1f6b4b";
                stroke = "#12422d";
                textFill = "#ffffff";
              }

              // Check active leg edge highlight on node
              const highlightedInLeg =
                activeLegIdx !== null &&
                legs[activeLegIdx] &&
                (legs[activeLegIdx].from === node || legs[activeLegIdx].to === node);

              return (
                <g
                  key={node}
                  style={{ cursor: "pointer" }}
                  onClick={() => setInspectedNode(node)}
                >
                  {(isInspected || highlightedInLeg) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r + 5}
                      fill="none"
                      stroke={highlightedInLeg ? "#c8431b" : "#161614"}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={1.8}
                  />
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize={denseGraph ? "8.5" : "10"}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={textFill}
                  >
                    {isDepot ? "D" : orderNum ?? ""}
                  </text>
                  {(!denseGraph || isDepot || isInspected || activeEdgeKeys.size < 20) && (
                    <text
                      x={cx}
                      y={cy + r + 13}
                      textAnchor="middle"
                      fontSize={denseGraph ? "9" : "10.5"}
                      fontWeight={isDepot || isInspected ? "700" : "600"}
                      fontFamily="IBM Plex Sans, sans-serif"
                      fill="#161614"
                    >
                      {node}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="node-inspector">
          <div>
            <strong>{inspectedNode}</strong>{" "}
            <span className="mono-tag">
              {distancesFromStart[inspectedNode] < Number.POSITIVE_INFINITY
                ? `${distancesFromStart[inspectedNode]} km from Depot`
                : "Unreachable"}
            </span>
            <div style={{ color: "#5c574e", marginTop: "3px" }}>
              Shortest Dijkstra path:{" "}
              <span className="mono-tag">
                {(pathsFromStart[inspectedNode] ?? []).join(" -> ") || inspectedNode}
              </span>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            {inspectedParcels.length > 0 ? (
              <span className="status-badge status-packed">
                Packed here: {inspectedParcels.map((p) => p.id).join(", ")}
              </span>
            ) : (
              <span className="status-badge status-skipped">
                {inspectedNode === "Depot" ? "Origin / Return Hub" : "No packed drop-offs"}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Right Column: Tour Sequence + Dijkstra Distance Table */}
      <div className="stack-col">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Phase 3 · Nearest Neighbor Tour</h2>
              <p className="panel-sub">
                <span className="mono-tag">O(V³ + VE)</span> · Click any leg to spotlight on map
              </p>
            </div>
            <span className="status-badge status-packed">{totalDistance} km total</span>
          </div>

          <div className="tour-chain">
            {route.slice(0, 14).map((stop, i) => (
              <span key={`${stop}-${i}`} style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span className={`tour-node-pill ${stop === "Depot" ? "depot" : ""}`}>
                  {stop}
                </span>
                {i < route.length - 1 && <span className="tour-arrow">&rarr;</span>}
              </span>
            ))}
            {route.length > 14 && (
              <span className="mono-tag">+{route.length - 14} more stops</span>
            )}
          </div>

          <div className="legs-scroll">
            {legs.map((leg, idx) => (
              <button
                type="button"
                key={`${leg.from}-${leg.to}-${idx}`}
                className={`leg-card ${activeLegIdx === idx ? "active" : ""}`}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveLegIdx(activeLegIdx === idx ? null : idx);
                  setInspectedNode(leg.to);
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: "13px" }}>
                    Leg {idx + 1}: {leg.from} &rarr; {leg.to}
                  </div>
                  <div style={{ fontSize: "11.5px", color: "#5c574e", marginTop: "2px" }}>
                    Path: <span className="mono-tag">{leg.path.join(" -> ")}</span>
                    {leg.deliveredParcelIds.length > 0 && (
                      <span style={{ marginLeft: "6px", color: "#1f6b4b", fontWeight: 600 }}>
                        Drop: {leg.deliveredParcelIds.join(", ")}
                      </span>
                    )}
                  </div>
                </div>
                <span className="mono-tag" style={{ fontWeight: 700 }}>
                  {leg.distance} km
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header" style={{ marginBottom: "8px" }}>
            <div>
              <h2 className="panel-title">Dijkstra Shortest Distances from Depot</h2>
              <p className="panel-sub">Click a hub chip to inspect its shortest path</p>
            </div>
          </div>
          <div className="dist-chips">
            {nodes.map((node) => (
              <button
                type="button"
                key={node}
                className={`dist-chip ${inspectedNode === node ? "active" : ""}`}
                onClick={() => setInspectedNode(node)}
              >
                {node}:{" "}
                {distancesFromStart[node] < Number.POSITIVE_INFINITY
                  ? `${distancesFromStart[node]} km`
                  : "∞"}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
