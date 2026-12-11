import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function ProgressTab({ user, selectedDate, onRefreshOverview, notify }) {
  const [weightKg, setWeightKg] = useState("");
  const [note, setNote] = useState("");
  const [weightLogs, setWeightLogs] = useState([]);
  const [waterLogs, setWaterLogs] = useState([]);
  const [consistency, setConsistency] = useState(null);

  async function loadLogs() {
    try {
      const [wRes, hRes, cRes] = await Promise.all([
        apiRequest("/api/progress/weight"),
        apiRequest(`/api/progress/water?date=${selectedDate}`),
        apiRequest(`/api/analytics/consistency?date=${selectedDate}`)
      ]);
      setWeightLogs(wRes.logs || []);
      setWaterLogs(hRes.logs || []);
      setConsistency(cRes);
    } catch (err) {
      notify(err.message);
    }
  }

  useEffect(() => {
    loadLogs();
  }, [selectedDate]);

  async function handleLogWeight(e) {
    e.preventDefault();
    try {
      await apiRequest("/api/progress/weight", {
        method: "POST",
        body: JSON.stringify({ weightKg: Number(weightKg), note: note.trim(), date: selectedDate })
      });
      setWeightKg("");
      setNote("");
      notify("Weight logged!", "success");
      await loadLogs();
      onRefreshOverview();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleDeleteWeight(id) {
    await apiRequest(`/api/progress/weight/${id}`, { method: "DELETE" });
    loadLogs();
  }

  async function handleDeleteWater(id) {
    await apiRequest(`/api/progress/water/${id}`, { method: "DELETE" });
    await loadLogs();
    onRefreshOverview();
  }

  // Build SVG Sparkline points
  const w = 440;
  const h = 130;
  let points = [];
  if (weightLogs.length >= 2) {
    const vals = weightLogs.map((l) => l.weightKg);
    const min = Math.min(...vals) - 1;
    const max = Math.max(...vals) + 1;
    points = weightLogs.map((l, idx) => {
      const x = (idx / (weightLogs.length - 1)) * (w - 24) + 12;
      const y = h - 16 - ((l.weightKg - min) / (max - min || 1)) * (h - 32);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });
  }

  const heightM = (Number(user?.height) || 170) / 100;
  const idealLowKg = Math.round(21 * heightM * heightM * 10) / 10;
  const idealHighKg = Math.round(23.5 * heightM * heightM * 10) / 10;
  const leanProteinTarget = Math.round((Number(user?.weight) || 70) * 1.6);

  return (
    <motion.div
      className="tab-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Healthy 8-Pack Athletic Physique Blueprint Card (Men & Women Original Photos) */}
      <div className="glass-card physique-hero-card">
        <div className="physique-dual-grid">
          <motion.div
            className={`physique-media-wrap ${user?.gender !== "female" ? "active-focus" : ""}`}
            whileHover={{ scale: 1.03 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
          >
            <img src="/images/bodybuilder-men.jpg" alt="Healthy Male Bodybuilder 8-Pack Physique" />
            <div className="food-media-scrim" />
            <div className="kcal-float-badge" style={{ borderColor: "rgba(255, 94, 58, 0.5)", color: "#ffd4c4" }}>
              Men &bull; 8-Pack
            </div>
          </motion.div>

          <motion.div
            className={`physique-media-wrap ${user?.gender === "female" ? "active-focus" : ""}`}
            whileHover={{ scale: 1.03 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
          >
            <img src="/images/bodybuilder-women.jpg" alt="Healthy Female Athlete Core Physique" />
            <div className="food-media-scrim" />
            <div className="kcal-float-badge" style={{ borderColor: "rgba(45, 212, 191, 0.45)", color: "#99f6e4" }}>
              Women &bull; 8-Pack
            </div>
          </motion.div>
        </div>

        <div>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <h3>Healthy Athletic &amp; 8-Pack Physique Target</h3>
              <span className="muted-sub">
                Balanced macros, progressive strength training &amp; optimal hydration
              </span>
            </div>
            <span className="streak-pill">Healthy Goal: {user?.goal || "maintain"}</span>
          </div>

          <p className="muted-sub" style={{ lineHeight: 1.55 }}>
            Visible core definition and metabolic health come from steady protein intake, micronutrient-dense
            whole foods, and sustainable daily calorie balance rather than crash dieting.
          </p>

          <div className="physique-stats-grid">
            <div className="macro-stat-box">
              <span>Current Weight</span>
              <strong>{user?.weight || "-"} kg</strong>
            </div>
            <div className="macro-stat-box">
              <span>BMI Status</span>
              <strong>{user?.bmi || "-"} ({user?.bmiCategory || "-"})</strong>
            </div>
            <div className="macro-stat-box">
              <span>Lean Ideal Range</span>
              <strong>{idealLowKg}&ndash;{idealHighKg} kg</strong>
            </div>
            <div className="macro-stat-box">
              <span>Athletic Protein</span>
              <strong>{leanProteinTarget}g / day</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="bento-grid-equal">
        <div className="glass-card">
          <div className="card-header">
            <h3>Weight Trend</h3>
            <span className="muted-sub">
              BMI: {user?.bmi || "-"} ({user?.bmiCategory || "-"})
            </span>
          </div>

          <div className="sparkline-box">
            {points.length >= 2 ? (
              <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "100%" }}>
                <defs>
                  <linearGradient id="sparkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ff541e" />
                    <stop offset="100%" stopColor="#ff3e6b" />
                  </linearGradient>
                </defs>
                <motion.polyline
                  fill="none"
                  stroke="url(#sparkGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={points.map((p) => `${p.x},${p.y}`).join(" ")}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
                {points.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#ff541e" strokeWidth="2" />
                ))}
              </svg>
            ) : (
              <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span className="muted-sub">Log at least 2 weight entries to render your animated trend curve.</span>
              </div>
            )}
          </div>

          <form onSubmit={handleLogWeight} style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <div className="pill-input-wrap">
              <input
                type="number"
                step="0.1"
                placeholder="Weight (kg)"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                required
              />
            </div>
            <div className="pill-input-wrap">
              <input type="text" placeholder="Optional note" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <button type="submit" className="gradient-pill-btn compact-btn">Log</button>
          </form>

          <ul className="tracks-list" style={{ marginTop: 14 }}>
            {weightLogs.length ? (
              [...weightLogs].reverse().map((wItem) => (
                <li key={wItem._id} className="track-item">
                  <div>
                    <strong>{wItem.weightKg} kg</strong>{" "}
                    <span className="muted-sub">&middot; {wItem.dateKey} {wItem.note ? `(${wItem.note})` : ""}</span>
                  </div>
                  <button type="button" className="danger-pill-btn" onClick={() => handleDeleteWeight(wItem._id)}>
                    <Trash2 size={13} />
                  </button>
                </li>
              ))
            ) : (
              <li className="track-item"><span className="muted-sub">No weight entries logged yet.</span></li>
            )}
          </ul>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <h3>Daily Hydration Logs</h3>
            <span className="muted-sub">{selectedDate}</span>
          </div>
          <ul className="tracks-list">
            {waterLogs.length ? (
              waterLogs.map((wItem) => (
                <li key={wItem._id} className="track-item">
                  <div>
                    <strong>{wItem.amountMl} ml</strong>{" "}
                    <span className="muted-sub">&middot; {new Date(wItem.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <button type="button" className="danger-pill-btn" onClick={() => handleDeleteWater(wItem._id)}>
                    <Trash2 size={13} />
                  </button>
                </li>
              ))
            ) : (
              <li className="track-item"><span className="muted-sub">No water logs for {selectedDate}.</span></li>
            )}
          </ul>
        </div>
      </div>

      {/* 90-Day Consistency Heatmap & Milestone Badges */}
      {consistency && (
        <div className="bento-grid-equal">
          <div className="glass-card">
            <div className="card-header">
              <h3>90-Day Nutrition Heatmap</h3>
              <span className="muted-sub">
                {consistency.activeDaysLast90} active days &middot; {consistency.streakDays}d streak
              </span>
            </div>
            <div className="heatmap-grid">
              {(consistency.heatmap || []).map((cell) => (
                <div
                  key={cell.dateKey}
                  className={`heat-cell ${cell.level > 0 ? `lvl-${cell.level}` : ""}`}
                  title={`${cell.dateKey}: ${cell.calories} kcal (${cell.entriesCount} meals)`}
                />
              ))}
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header">
              <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Award size={17} color="#ff541e" />
                <span>Milestone Badges</span>
              </h3>
              <span className="muted-sub">
                {(consistency.badges || []).filter((b) => b.unlocked).length} / {(consistency.badges || []).length} unlocked
              </span>
            </div>
            <div className="badges-grid">
              {(consistency.badges || []).map((b) => (
                <div key={b.id} className={`badge-card ${b.unlocked ? "unlocked" : ""}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <strong style={{ fontSize: 13 }}>{b.title}</strong>
                    <span className="role-pill">{b.progress}</span>
                  </div>
                  <p className="muted-sub">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
