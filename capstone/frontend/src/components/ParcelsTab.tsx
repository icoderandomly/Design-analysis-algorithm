import { useMemo, useState } from "react";
import type { PlannerOutput, Parcel } from "../algorithms/planner.ts";

interface ParcelsTabProps {
  parcels: Parcel[];
  capacity: number;
  plannerOutput: PlannerOutput;
  destinations: string[];
  onAddParcel: (parcel: Parcel) => void;
  onRemoveParcel: (id: string) => void;
}

export function ParcelsTab({
  parcels,
  capacity,
  plannerOutput,
  destinations,
  onAddParcel,
  onRemoveParcel,
}: ParcelsTabProps) {
  const [filter, setFilter] = useState<"all" | "packed" | "skipped">("all");
  const [search, setSearch] = useState("");

  const nextDefaultId = useMemo(() => {
    let maxNum = 100;
    for (const p of parcels) {
      const m = /^P(\d+)$/i.exec(p.id.trim());
      if (m) {
        maxNum = Math.max(maxNum, Number(m[1]));
      }
    }
    return `P${maxNum + 1}`;
  }, [parcels]);

  const [newId, setNewId] = useState("");
  const [newDest, setNewDest] = useState(destinations[0] ?? "North Point");
  const [newWeight, setNewWeight] = useState(4);
  const [newPriority, setNewPriority] = useState(8);
  const [newDeadline, setNewDeadline] = useState(2);

  const selectedIds = plannerOutput.knapsack.selectedIds;

  const filteredParcels = useMemo(() => {
    const query = search.trim().toLowerCase();
    return plannerOutput.sortedParcels.filter((p) => {
      const isPacked = selectedIds.has(p.id);
      if (filter === "packed" && !isPacked) return false;
      if (filter === "skipped" && isPacked) return false;
      if (
        query &&
        !p.id.toLowerCase().includes(query) &&
        !p.destination.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [plannerOutput.sortedParcels, selectedIds, filter, search]);

  const visibleRows = filteredParcels.slice(0, 200);
  const packedCount = plannerOutput.knapsack.selected.length;
  const skippedCount = plannerOutput.sortedParcels.length - packedCount;
  const utilizationPct =
    capacity > 0
      ? Math.min(100, Math.round((plannerOutput.knapsack.totalWeight / capacity) * 100))
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = (newId.trim() || nextDefaultId).toUpperCase();
    onAddParcel({
      id,
      destination: newDest || destinations[0] || "North Point",
      weight: Math.max(1, Math.round(newWeight)),
      priority: Math.max(1, Math.round(newPriority)),
      deadline: Math.max(1, Math.round(newDeadline)),
    });
    setNewId("");
  };

  return (
    <div className="two-col-main">
      {/* Left: Merge Sort Ranked Table */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Phase 1 &amp; 2A · Prioritized Parcel Manifest</h2>
            <p className="panel-sub">
              Sorted via Merge Sort <span className="mono-tag">O(n log n)</span> using key{" "}
              <span className="mono-tag">(-priority, deadline)</span>
            </p>
          </div>

          <div className="toolbar-inline">
            <div className="pill-tabs" role="tablist" aria-label="Filter parcels">
              <button
                type="button"
                className={`pill-tab ${filter === "all" ? "active" : ""}`}
                onClick={() => setFilter("all")}
              >
                All ({plannerOutput.sortedParcels.length})
              </button>
              <button
                type="button"
                className={`pill-tab ${filter === "packed" ? "active" : ""}`}
                onClick={() => setFilter("packed")}
              >
                Packed ({packedCount})
              </button>
              <button
                type="button"
                className={`pill-tab ${filter === "skipped" ? "active" : ""}`}
                onClick={() => setFilter("skipped")}
              >
                Skipped ({skippedCount})
              </button>
            </div>
            <input
              type="search"
              className="search-box"
              placeholder="Search ID or hub..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search parcels"
            />
          </div>
        </div>

        {/* Live DP vs Greedy Proof Strip */}
        <div className="audit-banner">
          <div className="audit-pill winner">
            <div className="audit-label">0/1 Knapsack DP (Optimal)</div>
            <div className="audit-score">
              {plannerOutput.knapsack.maxPriority} pts · {plannerOutput.knapsack.totalWeight}/
              {capacity} kg
            </div>
          </div>
          <div className="audit-pill">
            <div className="audit-label">Greedy · Priority First</div>
            <div className="audit-score">
              {plannerOutput.greedyByPriority.totalPriority} pts ·{" "}
              {plannerOutput.greedyByPriority.totalWeight}/{capacity} kg
            </div>
          </div>
          <div className="audit-pill">
            <div className="audit-label">Greedy · Value / Weight</div>
            <div className="audit-score">
              {plannerOutput.greedyByRatio.totalPriority} pts ·{" "}
              {plannerOutput.greedyByRatio.totalWeight}/{capacity} kg
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ID</th>
                <th>Destination</th>
                <th>Wt</th>
                <th>Priority</th>
                <th>Deadline</th>
                <th>P/W</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((p, idx) => {
                const isPacked = selectedIds.has(p.id);
                return (
                  <tr key={`${p.id}-${idx}`}>
                    <td>{idx + 1}</td>
                    <td>
                      <span className="mono-tag">{p.id}</span>
                    </td>
                    <td>{p.destination}</td>
                    <td>{p.weight} kg</td>
                    <td>
                      <strong>{p.priority}</strong>
                    </td>
                    <td>{p.deadline}h</td>
                    <td>{(p.priority / p.weight).toFixed(2)}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          isPacked ? "status-packed" : "status-skipped"
                        }`}
                      >
                        {isPacked ? "PACKED" : "SKIPPED"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon-remove"
                        onClick={() => onRemoveParcel(p.id)}
                        title={`Remove ${p.id}`}
                        aria-label={`Remove parcel ${p.id}`}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "20px", color: "#5c574e" }}>
                    No parcels match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filteredParcels.length > 200 && (
            <div className="table-note">
              Showing top 200 of {filteredParcels.length} prioritized parcels for responsive table
              rendering.
            </div>
          )}
        </div>
      </section>

      {/* Right Column: Add Custom Parcel + Packing Manifest */}
      <div className="stack-col">
        <section className="panel">
          <div className="panel-header" style={{ marginBottom: "10px" }}>
            <div>
              <h2 className="panel-title">Dispatch Intake · Add Custom Parcel</h2>
              <p className="panel-sub">Inserts into Merge Sort and re-optimizes Knapsack + Route</p>
            </div>
          </div>
          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="field-group">
              <label className="field-label" htmlFor="parcel-id">
                Parcel ID
              </label>
              <input
                id="parcel-id"
                className="field-input"
                type="text"
                placeholder={nextDefaultId}
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="parcel-dest">
                Destination Hub
              </label>
              <select
                id="parcel-dest"
                className="field-select"
                value={destinations.includes(newDest) ? newDest : destinations[0] ?? ""}
                onChange={(e) => setNewDest(e.target.value)}
              >
                {destinations.map((hub) => (
                  <option key={hub} value={hub}>
                    {hub}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="parcel-weight">
                Weight (kg)
              </label>
              <input
                id="parcel-weight"
                className="field-input"
                type="number"
                min={1}
                max={200}
                value={newWeight}
                onChange={(e) => setNewWeight(Number(e.target.value))}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="parcel-priority">
                Priority Score
              </label>
              <input
                id="parcel-priority"
                className="field-input"
                type="number"
                min={1}
                max={100}
                value={newPriority}
                onChange={(e) => setNewPriority(Number(e.target.value))}
              />
            </div>

            <div className="field-group full-span">
              <label className="field-label" htmlFor="parcel-deadline">
                Deadline (hours)
              </label>
              <input
                id="parcel-deadline"
                className="field-input"
                type="number"
                min={1}
                max={48}
                value={newDeadline}
                onChange={(e) => setNewDeadline(Number(e.target.value))}
              />
            </div>

            <div className="full-span">
              <button type="submit" className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }}>
                + Add Parcel &amp; Re-run Pipeline
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Phase 2B · Optimal Packing Manifest</h2>
              <p className="panel-sub">
                0/1 Knapsack DP <span className="mono-tag">O(nW)</span> · {utilizationPct}% load
                utilization
              </p>
            </div>
            <span className="status-badge status-packed">
              {plannerOutput.knapsack.totalWeight} / {capacity} kg
            </span>
          </div>

          <div className="packing-list">
            {plannerOutput.knapsack.selected.map((p) => (
              <div key={p.id} className="parcel-ticket">
                <div className="ticket-main">
                  <div className="ticket-title">
                    {p.id} &rarr; {p.destination}
                  </div>
                  <div className="ticket-meta">
                    Deadline {p.deadline}h · Ratio {(p.priority / p.weight).toFixed(2)} pts/kg
                  </div>
                </div>
                <div className="ticket-stats">
                  {p.weight} kg
                  <br />+{p.priority} pts
                </div>
              </div>
            ))}
            {plannerOutput.knapsack.selected.length === 0 && (
              <p className="panel-sub">
                No parcel fits within {capacity} kg vehicle capacity. Increase capacity to pack
                items.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
