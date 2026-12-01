import { useMemo, useState } from "react";
import type { PlannerOutput } from "../algorithms/planner.ts";

interface DpMatrixTabProps {
  capacity: number;
  plannerOutput: PlannerOutput;
}

export function DpMatrixTab({ capacity, plannerOutput }: DpMatrixTabProps) {
  const { sortedParcels, knapsack } = plannerOutput;
  const { dpTable, tracebackSet } = knapsack;

  const maxRows = Math.min(sortedParcels.length, 24);
  const maxCols = Math.min(capacity, 28);
  const isTruncated = sortedParcels.length > maxRows || capacity > maxCols;

  const defaultRow = maxRows;
  const defaultCol = maxCols;
  const [inspected, setInspected] = useState<{ i: number; cap: number }>({
    i: defaultRow,
    cap: defaultCol,
  });

  const activeI = Math.min(inspected.i, maxRows);
  const activeCap = Math.min(inspected.cap, maxCols);

  const inspectionDetails = useMemo(() => {
    if (activeI === 0) {
      return {
        title: `Base Row i = 0 (No parcels considered), capacity = ${activeCap} kg`,
        formula: `dp[0][${activeCap}] = 0`,
        decision: "Base case",
      };
    }
    const p = sortedParcels[activeI - 1];
    const skipVal = dpTable[activeI - 1]?.[activeCap] ?? 0;
    const canFit = p.weight <= activeCap;
    const takeVal = canFit
      ? p.priority + (dpTable[activeI - 1]?.[activeCap - p.weight] ?? 0)
      : null;
    const currentVal = dpTable[activeI]?.[activeCap] ?? 0;
    const tookItem = canFit && currentVal !== skipVal;

    return {
      title: `Cell dp[${activeI}][${activeCap}] · Parcel ${p.id} (w=${p.weight} kg, v=${p.priority})`,
      formula: canFit
        ? `max(skip: dp[${activeI - 1}][${activeCap}] = ${skipVal}, take: ${p.priority} + dp[${activeI - 1}][${activeCap - p.weight}] = ${takeVal}) = ${currentVal}`
        : `Parcel weight ${p.weight} > ${activeCap} kg -> skip: dp[${activeI - 1}][${activeCap}] = ${skipVal}`,
      decision: tookItem ? "TAKEN (value improved)" : "SKIPPED",
    };
  }, [activeI, activeCap, sortedParcels, dpTable]);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">0/1 Knapsack DP Matrix &amp; Traceback Path</h2>
          <p className="panel-sub">
            Hover or click any cell <span className="mono-tag">dp[i][w]</span> to inspect the
            exact recurrence comparison. Green outline shows backtracking path from{" "}
            <span className="mono-tag">
              dp[{sortedParcels.length}][{capacity}] = {knapsack.maxPriority}
            </span>
            .
          </p>
        </div>

        <div className="legend-row">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: "#fdf3dc", border: "1px solid #edd19a" }} />{" "}
            Value improved
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: "#e9f4ee", border: "1.5px solid #1f6b4b" }} />{" "}
            Traceback path
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: "#1f6b4b" }} /> Final Optimum
          </span>
        </div>
      </div>

      <div className="dp-inspector">
        <div>
          <strong>{inspectionDetails.title}</strong>
          <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: "12px", marginTop: "3px" }}>
            {inspectionDetails.formula}
          </div>
        </div>
        <span
          className={`status-badge ${
            inspectionDetails.decision.startsWith("TAKEN") ? "status-packed" : "status-skipped"
          }`}
        >
          {inspectionDetails.decision}
        </span>
      </div>

      <div className="dp-scroll">
        <table className="dp-table">
          <thead>
            <tr>
              <th className="dp-row-head">Parcel \ Cap (w)</th>
              {Array.from({ length: maxCols + 1 }, (_, cap) => (
                <th key={cap}>{cap}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxRows + 1 }, (_, i) => {
              const p = i > 0 ? sortedParcels[i - 1] : null;
              return (
                <tr key={i}>
                  <th className="dp-row-head">
                    {i === 0 ? "0 · Empty (∅)" : `${i} · ${p?.id} (w=${p?.weight}, v=${p?.priority})`}
                  </th>
                  {Array.from({ length: maxCols + 1 }, (_, cap) => {
                    const val = dpTable[i]?.[cap] ?? 0;
                    const prevVal = i > 0 ? dpTable[i - 1]?.[cap] ?? 0 : 0;
                    const improved = i > 0 && val > prevVal;
                    const onTrace = tracebackSet.has(`${i}:${cap}`);
                    const isOpt = i === sortedParcels.length && cap === capacity;
                    const isActive = i === activeI && cap === activeCap;

                    const classes = [
                      "dp-cell",
                      improved ? "improved" : "",
                      onTrace ? "traceback" : "",
                      isOpt ? "optimal" : "",
                      isActive ? "inspected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <td
                        key={cap}
                        className={classes}
                        onMouseEnter={() => setInspected({ i, cap })}
                        onClick={() => setInspected({ i, cap })}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {isTruncated && (
        <div className="table-note" style={{ marginTop: "8px", borderRadius: "5px" }}>
          Showing matrix slice 0..{maxRows} of {sortedParcels.length} parcels × capacities 0..
          {maxCols} of {capacity} kg for display readability. Full optimal solution remains{" "}
          <strong>{knapsack.maxPriority} pts</strong> ({knapsack.selected.length} parcels).
        </div>
      )}
    </section>
  );
}
