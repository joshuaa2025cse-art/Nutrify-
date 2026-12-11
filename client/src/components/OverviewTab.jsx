import React, { useState } from "react";
import { motion } from "framer-motion";
import { Award, ChefHat, Copy, Download, Droplets, Flame, Plus, Sparkles, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function OverviewTab({
  summary,
  weekly,
  categories,
  dailyReport,
  recommendations,
  recipes,
  tracks,
  foods,
  selectedDate,
  categoryRange,
  onSelectDate,
  onChangeRange,
  onFilterFoods,
  onInspectFood,
  onRefresh,
  notify
}) {
  const [selectedFoodId, setSelectedFoodId] = useState("");
  const [quantity, setQuantity] = useState(150);
  const [mealType, setMealType] = useState("Lunch");
  const [qtyDrafts, setQtyDrafts] = useState({});

  // Custom Recipe Builder state
  const [recipeName, setRecipeName] = useState("");
  const [recipeMealType, setRecipeMealType] = useState("Lunch");
  const [recipeFoodId, setRecipeFoodId] = useState("");
  const [recipeGrams, setRecipeGrams] = useState(100);
  const [recipeDraftIngredients, setRecipeDraftIngredients] = useState([]);

  const effectiveFoodId = selectedFoodId || foods[0]?._id || "";
  const pct = Math.max(0, Math.min(100, summary?.progressPercent || 0));
  const circumference = 364.42;
  const strokeDashoffset = circumference - (circumference * pct) / 100;

  const waterGoal = summary?.water?.goalMl || 2500;
  const waterIntake = summary?.water?.intakeMl || 0;
  const waterPct = Math.min(100, Math.round((waterIntake / waterGoal) * 100));

  const days = weekly?.days || [];
  const maxKcal = Math.max(summary?.calorieGoal || 2000, ...days.map((d) => d.calories || 0), 1);

  const pGrams = Number(summary?.totals?.protein || 0);
  const cGrams = Number(summary?.totals?.carbs || 0);
  const fGrams = Number(summary?.totals?.fats || 0);
  const totalMacro = pGrams + cGrams + fGrams || 1;
  const pPct = Math.round((pGrams / totalMacro) * 100);
  const cPct = Math.round((cGrams / totalMacro) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  async function handleLogMeal(e) {
    e.preventDefault();
    if (!effectiveFoodId) return notify("Please select a food first");
    try {
      await apiRequest("/api/tracks", {
        method: "POST",
        body: JSON.stringify({
          foodId: effectiveFoodId,
          quantity: Number(quantity),
          mealType,
          date: selectedDate
        })
      });
      notify("Meal logged!", "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleWater(amountMl) {
    try {
      await apiRequest("/api/progress/water", {
        method: "POST",
        body: JSON.stringify({ amountMl, date: selectedDate })
      });
      notify(`+${amountMl} ml logged`, "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleUpdateTrack(id, fallbackQty) {
    const nextQty = Number(qtyDrafts[id] ?? fallbackQty);
    try {
      await apiRequest(`/api/tracks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: nextQty })
      });
      notify("Quantity updated", "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleDeleteTrack(id) {
    try {
      await apiRequest(`/api/tracks/${id}`, { method: "DELETE" });
      notify("Track removed", "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleCopyYesterday() {
    try {
      const res = await apiRequest("/api/tracks/copy-day", {
        method: "POST",
        body: JSON.stringify({ targetDate: selectedDate })
      });
      notify(res.message, "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleLogRecommended(rec) {
    try {
      await apiRequest("/api/tracks", {
        method: "POST",
        body: JSON.stringify({
          foodId: rec.food._id,
          quantity: rec.suggestedGrams,
          mealType: "Snack",
          date: selectedDate
        })
      });
      notify(`Logged ${rec.suggestedGrams}g of ${rec.food.name}`, "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  function handleAddIngredient() {
    const id = recipeFoodId || foods[0]?._id;
    if (!id) return;
    const foodObj = foods.find((f) => f._id === id);
    if (!foodObj) return;
    setRecipeDraftIngredients((prev) => [
      ...prev,
      { foodId: id, name: foodObj.name, grams: Number(recipeGrams) || 100 }
    ]);
  }

  async function handleSaveRecipe(e) {
    e.preventDefault();
    if (!recipeDraftIngredients.length) return notify("Add at least 1 ingredient first");
    try {
      await apiRequest("/api/recipes", {
        method: "POST",
        body: JSON.stringify({
          name: recipeName.trim(),
          mealType: recipeMealType,
          ingredients: recipeDraftIngredients.map(({ foodId, grams }) => ({ foodId, grams }))
        })
      });
      setRecipeName("");
      setRecipeDraftIngredients([]);
      notify("Custom recipe saved!", "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleLogRecipe(recipeId) {
    try {
      const res = await apiRequest(`/api/recipes/${recipeId}/log`, {
        method: "POST",
        body: JSON.stringify({ date: selectedDate })
      });
      notify(res.message, "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleDeleteRecipe(recipeId) {
    try {
      await apiRequest(`/api/recipes/${recipeId}`, { method: "DELETE" });
      notify("Recipe removed", "success");
      onRefresh();
    } catch (err) {
      notify(err.message);
    }
  }

  function handleExportCsv() {
    const rows = [
      ["Date", "Food", "Meal Type", "Grams", "Calories", "Protein (g)", "Carbs (g)", "Fats (g)"],
      ...tracks.map((t) => [
        selectedDate,
        `"${(t.foodId?.name || "Food").replace(/"/g, '""')}"`,
        t.mealType,
        t.quantity,
        t.nutrition?.calories ?? 0,
        t.nutrition?.protein ?? 0,
        t.nutrition?.carbs ?? 0,
        t.nutrition?.fats ?? 0
      ])
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrify-meals-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("CSV nutrition log downloaded!", "success");
  }

  function handleExportDailyReport() {
    if (!dailyReport) return;
    const lines = [
      `NUTRIFY DAILY FINAL REPORT (${dailyReport.dateKey})`,
      `==========================================`,
      `Score: ${dailyReport.score}/100 (Grade ${dailyReport.grade})`,
      `Verdict: ${dailyReport.verdict}`,
      `Logging Streak: ${dailyReport.streakDays} day(s)`,
      `Calories: ${dailyReport.consumedCalories} / ${dailyReport.calorieGoal} kcal (Delta: ${dailyReport.calorieDelta > 0 ? "+" : ""}${dailyReport.calorieDelta} kcal)`,
      `Protein: ${dailyReport.totals?.protein ?? 0}g / ${dailyReport.proteinTargetGrams}g (${dailyReport.proteinProgressPercent}%)`,
      `Carbs: ${dailyReport.totals?.carbs ?? 0}g | Fats: ${dailyReport.totals?.fats ?? 0}g | Fiber: ${dailyReport.totals?.fiber ?? 0}g`,
      `Hydration: ${dailyReport.waterIntakeMl} / ${dailyReport.waterGoalMl} ml (${dailyReport.hydrationPercent}%)`,
      ``,
      `Micronutrients:`,
      `- Vitamin C: ${dailyReport.micronutrients?.vitaminC ?? 0} mg`,
      `- Calcium: ${dailyReport.micronutrients?.calcium ?? 0} mg`,
      `- Iron: ${dailyReport.micronutrients?.iron ?? 0} mg`,
      `- Potassium: ${dailyReport.micronutrients?.potassium ?? 0} mg`,
      ``,
      `Insights:`,
      ...(dailyReport.insights || []).map((tip) => `* ${tip}`)
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrify-report-${dailyReport.dateKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Daily report exported!", "success");
  }

  return (
    <motion.div
      className="tab-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="bento-grid-2">
        {/* Daily Calorie Ring + Mon-Sun Bars */}
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3>Daily Calorie Ring</h3>
              <span className="muted-sub">
                {summary?.remainingCalories ?? 0} kcal remaining ({pct}%)
              </span>
            </div>
            <span className="role-pill">Goal: {summary?.calorieGoal ?? 2000} kcal</span>
          </div>

          <div className="hero-metrics-row">
            <div className="ring-gauge">
              <svg viewBox="0 0 140 140">
                <defs>
                  <linearGradient id="emberGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ff541e" />
                    <stop offset="100%" stopColor="#ff3e6b" />
                  </linearGradient>
                </defs>
                <circle className="ring-bg" cx="70" cy="70" r="58" />
                <motion.circle
                  className="ring-fg"
                  cx="70"
                  cy="70"
                  r="58"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
              <div className="ring-center">
                <strong>{Math.round(summary?.totals?.calories || 0)}</strong>
                <span>kcal consumed</span>
              </div>
            </div>

            <div className="macro-pills-grid">
              <div className="macro-stat-box"><span>Protein ({pPct}%)</span><strong>{summary?.totals?.protein ?? 0}g</strong></div>
              <div className="macro-stat-box"><span>Carbs ({cPct}%)</span><strong>{summary?.totals?.carbs ?? 0}g</strong></div>
              <div className="macro-stat-box"><span>Fats ({fPct}%)</span><strong>{summary?.totals?.fats ?? 0}g</strong></div>
              <div className="macro-stat-box"><span>Fiber / BMI</span><strong>{summary?.totals?.fiber ?? 0}g / {summary?.bmi || "-"}</strong></div>
            </div>
          </div>

          <div className="macro-ratio-bar" title={`Protein ${pPct}% · Carbs ${cPct}% · Fats ${fPct}%`}>
            <motion.div className="macro-seg-p" initial={{ width: 0 }} animate={{ width: `${pPct}%` }} transition={{ duration: 0.7 }} />
            <motion.div className="macro-seg-c" initial={{ width: 0 }} animate={{ width: `${cPct}%` }} transition={{ duration: 0.7 }} />
            <motion.div className="macro-seg-f" initial={{ width: 0 }} animate={{ width: `${fPct}%` }} transition={{ duration: 0.7 }} />
          </div>

          <div className="meal-split-row">
            {["Breakfast", "Lunch", "Dinner", "Snack"].map((m) => (
              <div className="meal-chip" key={m}>
                <span>{m}</span>
                <strong>{summary?.mealBreakdown?.[m] ?? 0} kcal</strong>
              </div>
            ))}
          </div>

          <div className="weekly-bars-wrap">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h3>Weekly Intake (Mon &ndash; Sun)</h3>
              <span className="muted-sub">Avg: {weekly?.dailyAverageCalories ?? 0} kcal</span>
            </div>
            <div className="dash-bars">
              {days.map((day, idx) => {
                const barPct = Math.max(5, Math.min(100, Math.round((day.calories / maxKcal) * 100)));
                const selected = day.dateKey === selectedDate;
                return (
                  <div
                    key={day.dateKey}
                    className={`dash-bar-col ${selected ? "selected" : ""}`}
                    onClick={() => onSelectDate(day.dateKey)}
                    title={`${day.dateKey}: ${day.calories} kcal`}
                  >
                    <div className="dash-bar-track">
                      <motion.div
                        className="dash-bar-fill"
                        initial={{ height: "0%" }}
                        animate={{ height: `${barPct}%` }}
                        transition={{ delay: idx * 0.05, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                    <span>{day.dayLabel}</span>
                    <div className="dash-bar-val">{Math.round(day.calories)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hydration + Meal Logger */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glass-card">
            <div className="card-header">
              <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Droplets size={17} color="#2dd4bf" />
                <span>Hydration Tracker</span>
              </h3>
              <span className="muted-sub">{waterIntake} / {waterGoal} ml</span>
            </div>
            <div className="water-wave-bar">
              <motion.div
                className="water-wave-fill"
                initial={{ width: "0%" }}
                animate={{ width: `${waterPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[250, 500, 750].map((ml) => (
                <button key={ml} type="button" className="outline-pill-btn" onClick={() => handleWater(ml)}>
                  +{ml} ml
                </button>
              ))}
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header">
              <h3>Log Meal Entry</h3>
              <span className="muted-sub">Auto-scales macros</span>
            </div>
            <form onSubmit={handleLogMeal} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              <div className="pill-input-wrap">
                <input
                  type="text"
                  placeholder="Filter foods quickly..."
                  onChange={(e) => onFilterFoods(e.target.value)}
                />
              </div>
              <div className="pill-input-wrap">
                <select value={effectiveFoodId} onChange={(e) => setSelectedFoodId(e.target.value)} required>
                  {foods.length ? (
                    foods.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name} ({f.calories} kcal / {f.servingSize}{f.servingUnit})
                      </option>
                    ))
                  ) : (
                    <option value="">No foods available — seed foods.json as admin</option>
                  )}
                </select>
              </div>
              <div className="form-grid-2">
                <div className="pill-input-wrap">
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Grams"
                    required
                  />
                </div>
                <div className="pill-input-wrap">
                  <select value={mealType} onChange={(e) => setMealType(e.target.value)}>
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="gradient-pill-btn">
                <Plus size={16} />
                <span>Log Meal</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Category Breakdown + Tracked Meals */}
      <div className="bento-grid-2">
        <div className="glass-card">
          <div className="card-header">
            <h3>Category Breakdown</h3>
            <div style={{ display: "flex", gap: 6 }}>
              {["1d", "7d", "30d"].map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`outline-pill-btn ${categoryRange === r ? "active" : ""}`}
                  onClick={() => onChangeRange(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="cat-cards-grid">
            {categories.length ? (
              categories.slice(0, 6).map((c) => (
                <motion.div key={c.category} className="cat-card" whileHover={{ y: -3 }}>
                  <strong>{Number(c.calories).toFixed(1)} kcal</strong>
                  <span>{c.category} ({c.count})</span>
                </motion.div>
              ))
            ) : (
              <div className="cat-card">
                <strong>0 kcal</strong>
                <span>No entries in range</span>
              </div>
            )}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3>Tracked Meals</h3>
              <span className="muted-sub">{tracks.length} entries</span>
            </div>
            <button type="button" className="outline-pill-btn" onClick={handleCopyYesterday} title="Copy yesterday's meals into this date">
              <Copy size={13} />
              <span>Repeat Yesterday</span>
            </button>
          </div>
          <ul className="tracks-list">
            {tracks.length ? (
              tracks.map((t) => (
                <motion.li key={t._id} className="track-item" layout>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <img
                      src={t.foodId?.image || "/images/food-pulao.jpg"}
                      alt={t.foodId?.name || "Food"}
                      className="track-thumb"
                    />
                    <div>
                      <strong>{t.foodId?.name || "Food"}</strong> &middot; {t.mealType}
                      <div className="muted-sub">
                        {t.nutrition?.calories ?? 0} kcal &middot; P {t.nutrition?.protein ?? 0}g
                      </div>
                    </div>
                  </div>
                  <div className="track-actions">
                    <input
                      type="number"
                      className="mini-qty-input"
                      min={1}
                      value={qtyDrafts[t._id] ?? t.quantity}
                      onChange={(e) => setQtyDrafts({ ...qtyDrafts, [t._id]: e.target.value })}
                    />
                    <button
                      type="button"
                      className="outline-pill-btn"
                      style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                      onClick={() => handleUpdateTrack(t._id, t.quantity)}
                    >
                      Save
                    </button>
                    <button type="button" className="danger-pill-btn" onClick={() => handleDeleteTrack(t._id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </motion.li>
              ))
            ) : (
              <li className="track-item">
                <span className="muted-sub">No meals logged for {selectedDate}.</span>
              </li>
            )}
          </ul>
        </div>
      </div>
      {/* Final Result of the Day Scorecard */}
      {dailyReport && (
        <div className="glass-card daily-result-card">
          <div className="card-header">
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Award size={18} color="#ff541e" />
              <span>Final Result of the Day ({dailyReport.dateKey})</span>
            </h3>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="streak-pill">
                <Flame size={13} />
                <span>{dailyReport.streakDays} Day Streak</span>
              </span>
              <button type="button" className="outline-pill-btn" onClick={handleExportDailyReport}>
                <Download size={14} />
                <span>Report .txt</span>
              </button>
              <button type="button" className="outline-pill-btn" onClick={handleExportCsv}>
                <Download size={14} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="result-hero-row">
            <div className="grade-badge-box">
              <motion.div
                className="grade-circle"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 280, damping: 20 }}
              >
                <strong>{dailyReport.grade}</strong>
                <span>{dailyReport.score}/100</span>
              </motion.div>
              <div>
                <h4 style={{ fontSize: 18 }}>{dailyReport.verdict}</h4>
                <p className="muted-sub">
                  Net Calorie Balance: {dailyReport.calorieDelta > 0 ? "+" : ""}
                  {dailyReport.calorieDelta} kcal vs {dailyReport.calorieGoal} kcal goal
                </p>
              </div>
            </div>

            <div className="macro-pills-grid" style={{ maxWidth: 420 }}>
              <div className="macro-stat-box">
                <span>Protein Target</span>
                <strong>{dailyReport.proteinProgressPercent}% ({dailyReport.totals?.protein ?? 0}g/{dailyReport.proteinTargetGrams}g)</strong>
              </div>
              <div className="macro-stat-box">
                <span>Hydration Score</span>
                <strong>{dailyReport.hydrationPercent}% ({dailyReport.waterIntakeMl} ml)</strong>
              </div>
            </div>
          </div>

          <div className="micro-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", marginTop: 16 }}>
            <div className="micro-pill">Vitamin C: <strong>{dailyReport.micronutrients?.vitaminC ?? 0} mg</strong></div>
            <div className="micro-pill">Calcium: <strong>{dailyReport.micronutrients?.calcium ?? 0} mg</strong></div>
            <div className="micro-pill">Iron: <strong>{dailyReport.micronutrients?.iron ?? 0} mg</strong></div>
            <div className="micro-pill">Potassium: <strong>{dailyReport.micronutrients?.potassium ?? 0} mg</strong></div>
          </div>

          <ul className="insights-list">
            {(dailyReport.insights || []).map((tip, i) => (
              <li key={i} className="insight-item">
                <Sparkles size={14} color="#ff7a52" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Smart Finish-My-Day Macro Recommender + Custom Recipe Builder */}
      <div className="bento-grid-equal">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Sparkles size={16} color="#ff541e" />
                <span>Finish My Day Recommender</span>
              </h3>
              <span className="muted-sub">
                Remaining: {recommendations?.remainingCalories ?? 0} kcal &middot; Protein Gap: {recommendations?.proteinGapGrams ?? 0}g
              </span>
            </div>
          </div>
          <div className="rec-grid">
            {(recommendations?.recommendations || []).map((rec) => (
              <div key={rec.food._id} className="rec-card">
                <div className="rec-card-head">
                  <img src={rec.food.image || "/images/food-pulao.jpg"} alt={rec.food.name} className="track-thumb" />
                  <div>
                    <strong style={{ fontSize: 13 }}>{rec.food.name}</strong>
                    <div className="muted-sub">{rec.suggestedGrams}g &middot; {rec.reason}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="outline-pill-btn"
                  style={{ height: 32, justifyContent: "center", fontSize: 12 }}
                  onClick={() => handleLogRecommended(rec)}
                >
                  + Log {rec.suggestedGrams}g ({rec.projectedCalories} kcal)
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ChefHat size={16} color="#2dd4bf" />
                <span>Custom Meal Combos &amp; Recipes</span>
              </h3>
              <span className="muted-sub">Save multi-food meals and log in 1 click</span>
            </div>
          </div>

          <form onSubmit={handleSaveRecipe} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="form-grid-2">
              <div className="pill-input-wrap">
                <input
                  type="text"
                  placeholder="Recipe name (e.g. Power Breakfast)"
                  required
                  value={recipeName}
                  onChange={(e) => setRecipeName(e.target.value)}
                />
              </div>
              <div className="pill-input-wrap">
                <select value={recipeMealType} onChange={(e) => setRecipeMealType(e.target.value)}>
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snack">Snack</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div className="pill-input-wrap" style={{ flex: 2 }}>
                <select value={recipeFoodId || foods[0]?._id || ""} onChange={(e) => setRecipeFoodId(e.target.value)}>
                  {foods.map((f) => (
                    <option key={f._id} value={f._id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div className="pill-input-wrap" style={{ flex: 1 }}>
                <input type="number" min={1} value={recipeGrams} onChange={(e) => setRecipeGrams(e.target.value)} placeholder="g" />
              </div>
              <button type="button" className="outline-pill-btn" onClick={handleAddIngredient}>+ Add</button>
            </div>
            {recipeDraftIngredients.length > 0 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {recipeDraftIngredients.map((ing, idx) => (
                  <span key={`${ing.foodId}-${idx}`} className="role-pill">
                    {ing.name} ({ing.grams}g)
                  </span>
                ))}
              </div>
            )}
            <button type="submit" className="gradient-pill-btn compact-btn">Save Custom Recipe</button>
          </form>

          <ul className="tracks-list" style={{ marginTop: 12, maxHeight: 160 }}>
            {(recipes || []).length ? (
              recipes.map((r) => (
                <li key={r._id} className="track-item">
                  <div>
                    <strong>{r.name}</strong> &middot; {r.ingredients?.length || 0} items
                    <div className="muted-sub">
                      {r.totalNutrition?.calories ?? 0} kcal &middot; P {r.totalNutrition?.protein ?? 0}g
                    </div>
                  </div>
                  <div className="track-actions">
                    <button
                      type="button"
                      className="outline-pill-btn"
                      style={{ height: 30, fontSize: 12 }}
                      onClick={() => handleLogRecipe(r._id)}
                    >
                      1-Click Log
                    </button>
                    <button type="button" className="danger-pill-btn" onClick={() => handleDeleteRecipe(r._id)}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </li>
              ))
            ) : (
              <li className="track-item"><span className="muted-sub">No saved recipes yet.</span></li>
            )}
          </ul>
        </div>
      </div>

      {/* Featured Food Photography Quick-Log Strip */}
      {foods.length > 0 && (
        <div className="glass-card">
          <div className="card-header" style={{ marginBottom: 4 }}>
            <div>
              <h3>Chef&apos;s Nutrition Picks</h3>
              <span className="muted-sub">Click any dish to inspect micronutrients &amp; quick-log</span>
            </div>
            <span className="role-pill">{foods.length} dishes</span>
          </div>
          <div className="quick-food-strip">
            {(() => {
              const seenImgs = new Set();
              const picks = [];
              for (const f of foods) {
                const img = f.image || "/images/food-pulao.jpg";
                if (!seenImgs.has(img)) {
                  seenImgs.add(img);
                  picks.push(f);
                }
                if (picks.length === 6) break;
              }
              return picks;
            })().map((f) => (
              <motion.button
                key={f._id}
                type="button"
                className="quick-food-tile"
                whileHover={{ y: -4 }}
                onClick={() => onInspectFood && onInspectFood(f)}
              >
                <img src={f.image || "/images/food-pulao.jpg"} alt={f.name} />
                <div className="quick-food-tile-overlay">
                  <strong>{f.name}</strong>
                  <span>{f.calories} kcal &middot; P {f.protein}g</span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
