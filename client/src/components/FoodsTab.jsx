import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";

export default function FoodsTab({ user, onInspectFood, onOpenAddFood, onEditFood, onRefreshAll, notify }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [foodType, setFoodType] = useState("All");
  const [sort, setSort] = useState("name_asc");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);

  async function fetchCatalog() {
    const params = new URLSearchParams({ limit: "60", sort });
    if (search.trim()) params.set("search", search.trim());
    if (category !== "All") params.set("category", category);
    if (foodType !== "All") params.set("foodType", foodType);

    try {
      const data = await apiRequest(`/api/foods?${params.toString()}`);
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      notify(err.message);
    }
  }

  useEffect(() => {
    fetchCatalog();
  }, [search, category, foodType, sort]);

  async function handleDelete(id) {
    try {
      await apiRequest(`/api/foods/${id}`, { method: "DELETE" });
      notify("Food deleted", "success");
      fetchCatalog();
      onRefreshAll();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <motion.div
      className="tab-view"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="glass-card">
        <div className="card-header">
          <div>
            <h3>Nutrition Catalog</h3>
            <span className="muted-sub">{total} foods available</span>
          </div>
          {user?.role === "admin" && (
            <button type="button" className="gradient-pill-btn compact-btn" onClick={onOpenAddFood}>
              <Plus size={14} />
              <span>Add Food</span>
            </button>
          )}
        </div>

        <div className="catalog-toolbar">
          <div className="pill-input-wrap">
            <input type="text" placeholder="Search foods..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="pill-input-wrap">
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="All">All Categories</option>
              <option value="Indian Dishes">Indian Dishes</option>
              <option value="Breakfast">Breakfast</option>
              <option value="High Protein">High Protein</option>
              <option value="Healthy Bowls">Healthy Bowls</option>
              <option value="Protein">Protein</option>
              <option value="Fruits">Fruits</option>
              <option value="Vegetables">Vegetables</option>
              <option value="Grains">Grains</option>
              <option value="Dairy">Dairy</option>
              <option value="Beverages">Beverages</option>
              <option value="Snacks">Snacks</option>
              <option value="Nuts">Nuts</option>
            </select>
          </div>
          <div className="pill-input-wrap">
            <select value={foodType} onChange={(e) => setFoodType(e.target.value)}>
              <option value="All">All Diet Types</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
            </select>
          </div>
          <div className="pill-input-wrap">
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name_asc">Name (A-Z)</option>
              <option value="calories_asc">Calories (Low-High)</option>
              <option value="calories_desc">Calories (High-Low)</option>
              <option value="protein_desc">Protein (High-Low)</option>
            </select>
          </div>
          <button
            type="button"
            className="outline-pill-btn"
            onClick={() => {
              setSearch("");
              setCategory("All");
              setFoodType("All");
              setSort("name_asc");
            }}
          >
            Reset
          </button>
        </div>

        <div className="foods-grid">
          {items.length ? (
            items.map((f, idx) => (
              <motion.article
                key={f._id}
                className="food-card"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.35), duration: 0.35 }}
                whileHover={{ y: -5 }}
              >
                <div className="food-media">
                  <img src={f.image || "/images/food-pulao.jpg"} alt={f.name} />
                  <div className="food-media-scrim" />
                  <div className="food-media-badges">
                    <span className="role-pill">{f.category}</span>
                    <span className={f.foodType === "Vegetarian" ? "veg-dot" : "nonveg-dot"}>{f.foodType}</span>
                  </div>
                  <div className="kcal-float-badge">{f.calories} kcal / {f.servingSize}{f.servingUnit}</div>
                </div>
                <div className="food-card-body">
                  <h4>{f.name}</h4>
                  <div className="food-macros-mini">
                    <span>P: {f.protein}g</span>
                    <span>C: {f.carbs}g</span>
                    <span>F: {f.fats}g</span>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="outline-pill-btn"
                      style={{ height: 32, fontSize: 12 }}
                      onClick={() => onInspectFood(f)}
                    >
                      Details &amp; Log
                    </button>
                    {user?.role === "admin" && (
                      <>
                        <button
                          type="button"
                          className="outline-pill-btn"
                          style={{ height: 32, padding: "0 10px", fontSize: 12 }}
                          onClick={() => onEditFood && onEditFood(f)}
                          title="Edit food"
                        >
                          <Pencil size={12} />
                        </button>
                        <button type="button" className="danger-pill-btn" onClick={() => handleDelete(f._id)} title="Delete food">
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.article>
            ))
          ) : (
            <p className="muted-sub">No foods match your filter.</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
