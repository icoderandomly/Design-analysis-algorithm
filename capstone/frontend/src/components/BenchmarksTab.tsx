import { useState } from "react";
import { runPlannerPipeline } from "../algorithms/planner.ts";
import {
  DATASET_PRESETS,
  PYTHON_BASELINE_BENCHMARKS,
  type DatasetPreset,
} from "../data/datasets.ts";

interface LiveBenchmarkRow {
  id: DatasetPreset["id"];
  label: string;
  parcels: number;
  nodes: number;
  capacity: number;
  mergeSortMs: number;
  knapsackMs: number;
  routingMs: number;
  totalMs: number;
  routeDistance: number;
}

interface BenchmarksTabProps {
  routeMode: "full" | "selected";
}

export function BenchmarksTab({ routeMode }: BenchmarksTabProps) {
  const [rows, setRows] = useState<LiveBenchmarkRow[]>(() =>
    computeAllBenchmarks(routeMode)
  );

  function computeAllBenchmarks(mode: "full" | "selected"): LiveBenchmarkRow[] {
    return DATASET_PRESETS.map((preset) => {
      const result = runPlannerPipeline(
        preset.parcels,
        preset.graph,
        preset.defaultCapacity,
        mode
      );
      return {
        id: preset.id,
        label: preset.badge,
        parcels: preset.parcels.length,
        nodes: Object.keys(preset.graph).length,
        capacity: preset.defaultCapacity,
        mergeSortMs: result.timingsMs.mergeSort,
        knapsackMs: result.timingsMs.knapsack,
        routingMs: result.timingsMs.routing,
        totalMs: result.timingsMs.total,
        routeDistance: result.routeResult.totalDistance,
      };
    });
  }

  const maxTotal = Math.max(0.01, ...rows.map((r) => r.totalMs));
  const maxSeriesVal = Math.max(
    0.05,
    ...rows.flatMap((r) => [r.mergeSortMs, r.knapsackMs, r.routingMs])
  );

  // SVG chart dimensions
  const W = 540;
  const H = 220;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xAt = (idx: number) =>
    rows.length <= 1 ? padL + plotW / 2 : padL + (idx / (rows.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (val / maxSeriesVal) * plotH;

  const polylineFor = (picker: (r: LiveBenchmarkRow) => number) =>
    rows.map((r, i) => `${xAt(i).toFixed(1)},${yAt(picker(r)).toFixed(1)}`).join(" ");

  return (
    <div className="stack-col">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Multi-Scale Live Benchmark Suite</h2>
            <p className="panel-sub">
              Executes <span className="mono-tag">mergeSortParcels</span>,{" "}
              <span className="mono-tag">chooseParcels</span>, and{" "}
              <span className="mono-tag">nearestNeighborRoute</span> across all 4 scales using{" "}
              <span className="mono-tag">performance.now()</span>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setRows(computeAllBenchmarks(routeMode))}
          >
            Re-run Live Benchmarks
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Scale</th>
                <th>Parcels (n)</th>
                <th>Hubs (V)</th>
                <th>Cap (W)</th>
                <th>Merge Sort (ms)</th>
                <th>Knapsack DP (ms)</th>
                <th>Routing (ms)</th>
                <th>Total (ms)</th>
                <th>Tour Dist</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="mono-tag">{r.label}</span>
                  </td>
                  <td>{r.parcels}</td>
                  <td>{r.nodes}</td>
                  <td>{r.capacity} kg</td>
                  <td>{r.mergeSortMs.toFixed(3)}</td>
                  <td>{r.knapsackMs.toFixed(3)}</td>
                  <td>{r.routingMs.toFixed(3)}</td>
                  <td>
                    <strong>{r.totalMs.toFixed(3)}</strong>
                  </td>
                  <td>{r.routeDistance} km</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="bench-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Algorithm Scaling Curve (Live Browser Timings)</h2>
              <p className="panel-sub">Milliseconds per pipeline stage across parcel counts</p>
            </div>
            <div className="legend-row">
              <span className="legend-item">
                <span className="legend-dot" style={{ background: "#161614" }} /> Merge Sort
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: "#1f6b4b" }} /> Knapsack DP
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: "#c8431b" }} /> Routing
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t);
              const label = (maxSeriesVal * t).toFixed(2);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2dccd" strokeDasharray="3 3" />
                  <text
                    x={padL - 7}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#5c574e"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            <polyline
              fill="none"
              stroke="#161614"
              strokeWidth="2.2"
              points={polylineFor((r) => r.mergeSortMs)}
            />
            <polyline
              fill="none"
              stroke="#1f6b4b"
              strokeWidth="2.2"
              points={polylineFor((r) => r.knapsackMs)}
            />
            <polyline
              fill="none"
              stroke="#c8431b"
              strokeWidth="2.2"
              points={polylineFor((r) => r.routingMs)}
            />

            {rows.map((r, i) => (
              <g key={r.id}>
                <circle cx={xAt(i)} cy={yAt(r.mergeSortMs)} r="4" fill="#161614" />
                <circle cx={xAt(i)} cy={yAt(r.knapsackMs)} r="4" fill="#1f6b4b" />
                <circle cx={xAt(i)} cy={yAt(r.routingMs)} r="4" fill="#c8431b" />
                <text
                  x={xAt(i)}
                  y={H - 10}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#161614"
                >
                  n={r.parcels}
                </text>
              </g>
            ))}
          </svg>
        </section>

        <div className="stack-col">
          <section className="panel">
            <div className="panel-header" style={{ marginBottom: "10px" }}>
              <div>
                <h2 className="panel-title">Phase Breakdown Proportion</h2>
                <p className="panel-sub">Relative time split per dataset scale</p>
              </div>
            </div>
            {rows.map((r) => {
              const widthPct = Math.max(4, (r.totalMs / maxTotal) * 100);
              const sPct = (r.mergeSortMs / (r.totalMs || 1)) * 100;
              const dPct = (r.knapsackMs / (r.totalMs || 1)) * 100;
              const rPct = (r.routingMs / (r.totalMs || 1)) * 100;
              return (
                <div key={r.id} className="bar-row">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "12px",
                      fontFamily: "IBM Plex Mono, monospace",
                    }}
                  >
                    <span>
                      {r.label} ({r.parcels}p)
                    </span>
                    <strong>{r.totalMs.toFixed(3)} ms</strong>
                  </div>
                  <div className="bar-track">
                    <div style={{ width: `${widthPct}%`, display: "flex" }}>
                      <div className="bar-seg-sort" style={{ width: `${sPct}%` }} title="Merge Sort" />
                      <div className="bar-seg-dp" style={{ width: `${dPct}%` }} title="Knapsack DP" />
                      <div className="bar-seg-route" style={{ width: `${rPct}%` }} title="Routing" />
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="panel">
            <div className="panel-header" style={{ marginBottom: "8px" }}>
              <div>
                <h2 className="panel-title">Python Baseline (benchmark_results.csv)</h2>
                <p className="panel-sub">
                  Recorded by <span className="mono-tag">python main.py --benchmark</span> (W = 18 kg)
                </p>
              </div>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Parcels</th>
                  <th>Merge Sort</th>
                  <th>Knapsack DP</th>
                </tr>
              </thead>
              <tbody>
                {PYTHON_BASELINE_BENCHMARKS.map((row) => (
                  <tr key={row.parcels}>
                    <td>{row.parcels}</td>
                    <td>{row.mergeSortMs.toFixed(4)} ms</td>
                    <td>{row.knapsackMs.toFixed(4)} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
