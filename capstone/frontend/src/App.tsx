import { useMemo, useState } from "react";
import { runPlannerPipeline, type Parcel } from "./algorithms/planner.ts";
import { DATASET_PRESETS, cloneParcels, type DatasetPreset } from "./data/datasets.ts";
import { ParcelsTab } from "./components/ParcelsTab.tsx";
import { RouteGraphTab } from "./components/RouteGraphTab.tsx";
import { DpMatrixTab } from "./components/DpMatrixTab.tsx";
import { BenchmarksTab } from "./components/BenchmarksTab.tsx";

type ActiveTab = "parcels" | "route" | "dp" | "benchmarks";

export function App() {
  const [presetId, setPresetId] = useState<DatasetPreset["id"]>("capstone");
  const activePreset = useMemo(
    () => DATASET_PRESETS.find((d) => d.id === presetId) ?? DATASET_PRESETS[0],
    [presetId]
  );

  const [parcels, setParcels] = useState<Parcel[]>(() =>
    cloneParcels(activePreset.parcels)
  );
  const [capacity, setCapacity] = useState<number>(activePreset.defaultCapacity);
  const [routeMode, setRouteMode] = useState<"full" | "selected">("full");
  const [activeTab, setActiveTab] = useState<ActiveTab>("parcels");
  const [runNonce, setRunNonce] = useState<number>(0);

  const plannerOutput = useMemo(
    () => runPlannerPipeline(parcels, activePreset.graph, capacity, routeMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parcels, activePreset.graph, capacity, routeMode, runNonce]
  );

  const destinations = useMemo(
    () => Object.keys(activePreset.graph).filter((node) => node !== "Depot"),
    [activePreset.graph]
  );

  const handlePresetChange = (nextId: DatasetPreset["id"]) => {
    const nextPreset = DATASET_PRESETS.find((d) => d.id === nextId) ?? DATASET_PRESETS[0];
    setPresetId(nextId);
    setParcels(cloneParcels(nextPreset.parcels));
    setCapacity(nextPreset.defaultCapacity);
  };

  const handleReset = () => {
    setParcels(cloneParcels(activePreset.parcels));
    setCapacity(activePreset.defaultCapacity);
    setRunNonce((n) => n + 1);
  };

  const handleAddParcel = (parcel: Parcel) => {
    setParcels((prev) => [...prev, parcel]);
  };

  const handleRemoveParcel = (id: string) => {
    setParcels((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  };

  const uniqueStopCount = new Set(
    plannerOutput.routeResult.route.filter((n) => n !== "Depot")
  ).size;

  const weightPct =
    capacity > 0
      ? Math.min(100, Math.round((plannerOutput.knapsack.totalWeight / capacity) * 100))
      : 0;

  const sliderMax = Math.max(40, activePreset.defaultCapacity * 2);

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-inner">
          <div className="brand-group">
            <div className="brand-stamp" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 6h11v10H3V6Zm11 3h3.6L21 12.6V16h-7V9Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <circle cx="7" cy="17.5" r="1.8" fill="currentColor" />
                <circle cx="17.5" cy="17.5" r="1.8" fill="currentColor" />
              </svg>
            </div>
            <div>
              <div className="brand-kicker">ETCCDA302 · Design &amp; Analysis of Algorithms</div>
              <h1 className="brand-title">Mini-Courier Planner</h1>
              <p className="brand-sub">
                Merge Sort &rarr; 0/1 Knapsack DP &rarr; Dijkstra Shortest Paths &rarr; Nearest
                Neighbor TSP
              </p>
            </div>
          </div>

          <div className="manifest-meta">
            <span className="author-tag">Harsh Singh · 2501730400</span>
            <a
              className="repo-link"
              href="https://github.com/icoderandomly/Design-analysis-algorithm/tree/main/capstone"
              target="_blank"
              rel="noreferrer"
            >
              GitHub Repo {"\u2197"}
            </a>
          </div>
        </div>
      </header>

      <main className="workspace">
        {/* Global Controls Deck */}
        <section className="controls-deck" aria-label="Planner Controls">
          <div className="field-group">
            <label className="field-label" htmlFor="dataset-select">
              <span>Dataset Scale</span>
              <span style={{ color: "#c8431b" }}>{activePreset.badge}</span>
            </label>
            <select
              id="dataset-select"
              className="field-select"
              value={presetId}
              onChange={(e) => handlePresetChange(e.target.value as DatasetPreset["id"])}
            >
              {DATASET_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="capacity-input">
              <span>Vehicle Capacity (kg)</span>
              <span>Max {sliderMax} kg</span>
            </label>
            <div className="capacity-row">
              <input
                id="capacity-input"
                type="number"
                min={0}
                max={500}
                className="field-input capacity-number"
                value={capacity}
                onChange={(e) => setCapacity(Math.max(0, Number(e.target.value)))}
              />
              <input
                type="range"
                min={0}
                max={sliderMax}
                className="capacity-slider"
                value={Math.min(capacity, sliderMax)}
                onChange={(e) => setCapacity(Number(e.target.value))}
                aria-label="Vehicle capacity slider"
              />
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Route Scope</span>
            <div className="segmented-toggle" role="group" aria-label="Route scope">
              <button
                type="button"
                className={`segmented-btn ${routeMode === "full" ? "active" : ""}`}
                onClick={() => setRouteMode("full")}
                title="Visit every city hub in the network (matches main.py)"
              >
                All Hubs
              </button>
              <button
                type="button"
                className={`segmented-btn ${routeMode === "selected" ? "active" : ""}`}
                onClick={() => setRouteMode("selected")}
                title="Visit only hubs receiving Knapsack-selected parcels"
              >
                Packed Stops
              </button>
            </div>
          </div>

          <div className="action-strip">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setRunNonce((n) => n + 1)}
            >
              Run Planner
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              Reset
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setActiveTab("benchmarks")}
            >
              Benchmarks
            </button>
          </div>
        </section>

        {/* 5-Column Balanced KPI Strip */}
        <section className="kpi-strip" aria-label="Dispatch Summary Metrics">
          <div className="kpi-cell">
            <span className="kpi-label">Selected Parcels</span>
            <span className="kpi-value">{plannerOutput.knapsack.selected.length}</span>
            <span className="kpi-sub">of {parcels.length} total parcels</span>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Van Weight Used</span>
            <span className="kpi-value">
              {plannerOutput.knapsack.totalWeight} / {capacity} kg
            </span>
            <div className="meter-track" aria-hidden="true">
              <div className="meter-fill" style={{ width: `${weightPct}%` }} />
            </div>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Max Priority Score</span>
            <span className="kpi-value accent-stamp">
              {plannerOutput.knapsack.maxPriority}
            </span>
            <span className="kpi-sub">0/1 Knapsack Optimal</span>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Total Route Distance</span>
            <span className="kpi-value accent-pine">
              {plannerOutput.routeResult.totalDistance} km
            </span>
            <span className="kpi-sub">{uniqueStopCount} unique stops</span>
          </div>

          <div className="kpi-cell">
            <span className="kpi-label">Pipeline Runtime</span>
            <span className="kpi-value">
              {plannerOutput.timingsMs.total.toFixed(3)} ms
            </span>
            <span className="kpi-sub">
              Sort {plannerOutput.timingsMs.mergeSort.toFixed(2)} | DP{" "}
              {plannerOutput.timingsMs.knapsack.toFixed(2)} | Route{" "}
              {plannerOutput.timingsMs.routing.toFixed(2)}
            </span>
          </div>
        </section>

        {/* Tab Navigation */}
        <nav className="tab-rail" role="tablist" aria-label="Workbench Sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "parcels"}
            className={`tab-btn ${activeTab === "parcels" ? "active" : ""}`}
            onClick={() => setActiveTab("parcels")}
          >
            <span className="tab-index">01</span> Parcels &amp; Packing Plan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "route"}
            className={`tab-btn ${activeTab === "route" ? "active" : ""}`}
            onClick={() => setActiveTab("route")}
          >
            <span className="tab-index">02</span> Route &amp; City Graph
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "dp"}
            className={`tab-btn ${activeTab === "dp" ? "active" : ""}`}
            onClick={() => setActiveTab("dp")}
          >
            <span className="tab-index">03</span> Knapsack DP Matrix
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "benchmarks"}
            className={`tab-btn ${activeTab === "benchmarks" ? "active" : ""}`}
            onClick={() => setActiveTab("benchmarks")}
          >
            <span className="tab-index">04</span> Multi-Scale Benchmarks
          </button>
        </nav>

        {/* Active Tab View */}
        {activeTab === "parcels" && (
          <ParcelsTab
            parcels={parcels}
            capacity={capacity}
            plannerOutput={plannerOutput}
            destinations={destinations}
            onAddParcel={handleAddParcel}
            onRemoveParcel={handleRemoveParcel}
          />
        )}

        {activeTab === "route" && (
          <RouteGraphTab
            graph={activePreset.graph}
            coordinates={activePreset.coordinates}
            plannerOutput={plannerOutput}
            routeMode={routeMode}
          />
        )}

        {activeTab === "dp" && (
          <DpMatrixTab capacity={capacity} plannerOutput={plannerOutput} />
        )}

        {activeTab === "benchmarks" && <BenchmarksTab routeMode={routeMode} />}
      </main>
    </div>
  );
}

export default App;
