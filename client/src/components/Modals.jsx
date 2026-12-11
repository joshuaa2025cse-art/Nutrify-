import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, Send, X } from "lucide-react";
import { apiRequest } from "../api/client";

const STUDIO_FOOD_IMAGES = [
  { label: "Vegetable Pulao", value: "/images/food-pulao.jpg" },
  { label: "Paneer Tikka", value: "/images/food-paneer.jpg" },
  { label: "Masala Dosa", value: "/images/food-dosa.jpg" },
  { label: "Grilled Chicken", value: "/images/food-chicken.jpg" },
  { label: "Salmon Quinoa Bowl", value: "/images/food-salmon.jpg" },
  { label: "Avocado Toast", value: "/images/food-avocado.jpg" },
  { label: "Greek Berry Bowl", value: "/images/food-berries.jpg" },
  { label: "Toasted Oats", value: "/images/food-oats.jpg" },
  { label: "Matcha Almond Latte", value: "/images/food-matcha.jpg" },
  { label: "Roasted Trail Nuts", value: "/images/food-nuts.jpg" }
];

function getGuestTicketIds() {
  try {
    return JSON.parse(localStorage.getItem("nutrify_guest_tickets") || "[]");
  } catch {
    return [];
  }
}

function saveGuestTicketId(id) {
  const existing = getGuestTicketIds();
  if (!existing.includes(id)) {
    localStorage.setItem("nutrify_guest_tickets", JSON.stringify([id, ...existing].slice(0, 20)));
  }
}

export function ContactModal({ open, user, onClose, notify }) {
  const [view, setView] = useState("new"); // "new" | "chats"
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [tickets, setTickets] = useState([]);
  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [lastWaLink, setLastWaLink] = useState("");

  useEffect(() => {
    if (user && open) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        email: prev.email || user.email || ""
      }));
    }
  }, [user, open]);

  async function fetchTickets() {
    try {
      const ids = getGuestTicketIds();
      const query = !user && ids.length ? `?ids=${encodeURIComponent(ids.join(","))}` : "";
      const res = await apiRequest(`/api/contact/my-tickets${query}`);
      const list = res.items || [];
      setTickets(list);
      if (activeTicket) {
        const refreshed = list.find((t) => t._id === activeTicket._id);
        if (refreshed) setActiveTicket(refreshed);
      }
    } catch {
      // ignore polling errors silently
    }
  }

  useEffect(() => {
    if (!open) return;
    fetchTickets();
    const timer = setInterval(fetchTickets, 4500);
    return () => clearInterval(timer);
  }, [open, user, activeTicket?._id]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/contact", {
        method: "POST",
        body: JSON.stringify(form)
      });
      if (res.ticket?._id) {
        saveGuestTicketId(res.ticket._id);
        setActiveTicket(res.ticket);
      }
      setLastWaLink(res.waLink || "");
      setForm({ name: user?.name || "", email: user?.email || "", phone: "", subject: "", message: "" });
      setView("chats");
      await fetchTickets();
      notify(res.message, "success");
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleSendReply(e) {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    try {
      const res = await apiRequest(`/api/contact/tickets/${activeTicket._id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: replyText.trim() })
      });
      setReplyText("");
      setActiveTicket(res.ticket);
      if (res.waLink) setLastWaLink(res.waLink);
      await fetchTickets();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="modal-card"
            style={{ maxWidth: 560 }}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
          >
            <div className="modal-head">
              <h3>Contact Nutrify &amp; WhatsApp Chat</h3>
              <button type="button" className="close-btn" onClick={onClose}><X size={20} /></button>
            </div>

            <div className="wa-banner">
              <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <MessageCircle size={16} />
                <span>WhatsApp Support: <strong>+91 8056922644</strong></span>
              </span>
              <a
                href={lastWaLink || "https://wa.me/918056922644?text=Hello%20Nutrify%20Support"}
                target="_blank"
                rel="noreferrer"
                className="wa-action-btn"
                style={{ height: 30, fontSize: 11, padding: "0 12px" }}
              >
                Open WhatsApp
              </a>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`outline-pill-btn ${view === "new" ? "active" : ""}`}
                onClick={() => setView("new")}
              >
                New Message
              </button>
              <button
                type="button"
                className={`outline-pill-btn ${view === "chats" ? "active" : ""}`}
                onClick={() => {
                  setView("chats");
                  fetchTickets();
                }}
              >
                My Chats ({tickets.length})
              </button>
            </div>

            {view === "new" ? (
              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="form-grid-2">
                  <div className="pill-input-wrap"><input type="text" placeholder="Your Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="pill-input-wrap"><input type="email" placeholder="Email Address" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                </div>
                <div className="form-grid-2">
                  <div className="pill-input-wrap"><input type="tel" placeholder="Your WhatsApp / Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="pill-input-wrap"><input type="text" placeholder="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
                </div>
                <div className="textarea-wrap"><textarea rows={3} placeholder="Write your message to +91 8056922644..." required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
                <button type="submit" className="gradient-pill-btn">
                  <Send size={15} />
                  <span>Send to Support &amp; WhatsApp (8056922644)</span>
                </button>
              </form>
            ) : (
              <div>
                {tickets.length === 0 ? (
                  <p className="muted-sub">No support chats yet. Send a message to start chatting with +91 8056922644.</p>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                      {tickets.map((t) => (
                        <button
                          key={t._id}
                          type="button"
                          className={`outline-pill-btn ${activeTicket?._id === t._id ? "active" : ""}`}
                          style={{ height: 30, fontSize: 11, padding: "0 11px" }}
                          onClick={() => {
                            setActiveTicket(t);
                            if (t.whatsappDelivery?.waLink) setLastWaLink(t.whatsappDelivery.waLink);
                          }}
                        >
                          {t.subject} ({t.status})
                        </button>
                      ))}
                    </div>

                    {activeTicket && (
                      <>
                        <div className="chat-thread-box">
                          {(activeTicket.replies || []).map((r, i) => (
                            <div key={r._id || i} className={`chat-bubble ${r.sender}`}>
                              <div className="chat-meta">
                                {r.senderName} &middot; {r.channel === "whatsapp" ? "WhatsApp" : "In-App"}
                              </div>
                              <div>{r.body}</div>
                            </div>
                          ))}
                        </div>

                        {(activeTicket.whatsappDelivery?.waLink || lastWaLink) && (
                          <div style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                            <span className="muted-sub">
                              Send directly to WhatsApp +91 8056922644 or reply below:
                            </span>
                            <a
                              href={activeTicket.whatsappDelivery?.waLink || lastWaLink}
                              target="_blank"
                              rel="noreferrer"
                              className="wa-action-btn"
                              style={{ height: 30, fontSize: 11, padding: "0 12px" }}
                            >
                              Send via WhatsApp
                            </a>
                          </div>
                        )}

                        <form onSubmit={handleSendReply} style={{ display: "flex", gap: 8 }}>
                          <div className="pill-input-wrap" style={{ flex: 1 }}>
                            <input
                              type="text"
                              placeholder="Write follow-up message..."
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              required
                            />
                          </div>
                          <button type="submit" className="gradient-pill-btn compact-btn">
                            <Send size={14} />
                          </button>
                        </form>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FoodDetailModal({ food, summary, selectedDate, onClose, onLogged, notify }) {
  const [simGrams, setSimGrams] = useState(100);
  const [simMealType, setSimMealType] = useState("Snack");

  useEffect(() => {
    if (food) {
      setSimGrams(Number(food.servingSize) || 100);
      setSimMealType("Snack");
    }
  }, [food]);

  const baseServing = Number(food?.servingSize) > 0 ? Number(food.servingSize) : 100;
  const ratio = simGrams / baseServing;
  const simCal = Math.round((food?.calories || 0) * ratio);
  const simPro = Math.round((food?.protein || 0) * ratio * 10) / 10;
  const simCarb = Math.round((food?.carbs || 0) * ratio * 10) / 10;
  const simFat = Math.round((food?.fats || 0) * ratio * 10) / 10;

  const calGoal = summary?.calorieGoal || 2000;
  const currentCal = summary?.totals?.calories || 0;
  const projectedPct = Math.min(100, Math.round(((currentCal + simCal) / calGoal) * 100));

  async function handleQuickLog() {
    if (!food) return;
    try {
      await apiRequest("/api/tracks", {
        method: "POST",
        body: JSON.stringify({
          foodId: food._id,
          quantity: Number(simGrams),
          mealType: simMealType,
          date: selectedDate
        })
      });
      onClose();
      notify(`Logged ${simGrams}g of ${food.name}`, "success");
      onLogged();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <AnimatePresence>
      {food && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
          >
            <div className="modal-head">
              <h3>{food.name}</h3>
              <button type="button" className="close-btn" onClick={onClose}><X size={20} /></button>
            </div>
            <div className="modal-food-hero">
              <img src={food.image || "/images/food-pulao.jpg"} alt={food.name} />
              <div className="food-media-scrim" />
              <div className="kcal-float-badge">{simCal} kcal @ {simGrams}{food.servingUnit || "g"}</div>
            </div>
            <p className="muted-sub">
              {food.category} &middot; {food.foodType}
            </p>

            {/* Live Portion Simulator Slider */}
            <div className="portion-slider-box">
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <strong>Portion Simulator: {simGrams}g</strong>
                <span style={{ color: "#ff8c69" }}>Projected Goal: {projectedPct}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={500}
                step={5}
                value={simGrams}
                onChange={(e) => setSimGrams(Number(e.target.value))}
                className="portion-range"
              />
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
                {[50, 100, 150, 250].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`outline-pill-btn ${simGrams === g ? "active" : ""}`}
                    style={{ height: 28, padding: "0 10px", fontSize: 11 }}
                    onClick={() => setSimGrams(g)}
                  >
                    {g}g
                  </button>
                ))}
                <select
                  className="lang-select"
                  value={simMealType}
                  onChange={(e) => setSimMealType(e.target.value)}
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snack">Snack</option>
                </select>
              </div>
            </div>

            <div className="micro-grid">
              <div className="micro-pill">Calories: <strong>{simCal}</strong></div>
              <div className="micro-pill">Protein: <strong>{simPro}g</strong></div>
              <div className="micro-pill">Carbs: <strong>{simCarb}g</strong></div>
              <div className="micro-pill">Fats: <strong>{simFat}g</strong></div>
              <div className="micro-pill">Fiber: <strong>{food.fiber}g</strong></div>
              <div className="micro-pill">Sugar: <strong>{food.sugar}g</strong></div>
              <div className="micro-pill">Sodium: <strong>{food.sodium}mg</strong></div>
              <div className="micro-pill">Vitamin C: <strong>{food.vitaminC}mg</strong></div>
              <div className="micro-pill">Iron: <strong>{food.iron}mg</strong></div>
            </div>
            <button type="button" className="gradient-pill-btn" style={{ width: "100%" }} onClick={handleQuickLog}>
              Log {simGrams}{food.servingUnit || "g"} ({simCal} kcal) to {selectedDate}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AddFoodModal({ open, editingFood, onClose, onSaved, notify }) {
  const [form, setForm] = useState({
    name: "",
    category: "Indian Dishes",
    foodType: "Vegetarian",
    image: "/images/food-pulao.jpg",
    servingSize: 100,
    calories: "",
    protein: "",
    carbs: "",
    fats: "",
    fiber: ""
  });

  useEffect(() => {
    if (editingFood) {
      setForm({
        name: editingFood.name || "",
        category: editingFood.category || "Indian Dishes",
        foodType: editingFood.foodType || "Vegetarian",
        image: editingFood.image || "/images/food-pulao.jpg",
        servingSize: editingFood.servingSize || 100,
        calories: editingFood.calories ?? "",
        protein: editingFood.protein ?? "",
        carbs: editingFood.carbs ?? "",
        fats: editingFood.fats ?? "",
        fiber: editingFood.fiber ?? ""
      });
    } else {
      setForm({
        name: "",
        category: "Indian Dishes",
        foodType: "Vegetarian",
        image: "/images/food-pulao.jpg",
        servingSize: 100,
        calories: "",
        protein: "",
        carbs: "",
        fats: "",
        fiber: ""
      });
    }
  }, [editingFood, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        servingSize: Number(form.servingSize),
        servingUnit: "g",
        calories: Number(form.calories),
        protein: Number(form.protein),
        carbs: Number(form.carbs),
        fats: Number(form.fats),
        fiber: Number(form.fiber)
      };

      if (editingFood?._id) {
        await apiRequest(`/api/foods/${editingFood._id}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
        notify("Food updated!", "success");
      } else {
        await apiRequest("/api/foods", {
          method: "POST",
          body: JSON.stringify({
            ...payload,
            sugar: 0,
            saturatedFat: 0,
            cholesterol: 0,
            sodium: 0,
            potassium: 0,
            vitaminC: 0,
            calcium: 0,
            iron: 0
          })
        });
        notify("Food added to catalog!", "success");
      }
      onClose();
      onSaved();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
          >
            <div className="modal-head">
              <h3>{editingFood ? `Edit ${editingFood.name}` : "Add Food to Catalog"}</h3>
              <button type="button" className="close-btn" onClick={onClose}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="form-grid-2">
                <div className="pill-input-wrap"><input type="text" placeholder="Food Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="pill-input-wrap">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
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
              </div>
              <div className="form-grid-2">
                <div className="pill-input-wrap">
                  <select value={form.foodType} onChange={(e) => setForm({ ...form, foodType: e.target.value })}>
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Non-Vegetarian">Non-Vegetarian</option>
                  </select>
                </div>
                <div className="pill-input-wrap">
                  <select value={STUDIO_FOOD_IMAGES.some((x) => x.value === form.image) ? form.image : ""} onChange={(e) => e.target.value && setForm({ ...form, image: e.target.value })}>
                    <option value="">Studio Image Preset...</option>
                    {STUDIO_FOOD_IMAGES.map((img) => (
                      <option key={img.value} value={img.value}>{img.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pill-input-wrap"><input type="text" placeholder="Image URL" required value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></div>
              <div className="form-grid-3">
                <div className="pill-input-wrap"><input type="number" placeholder="Serving (g)" required value={form.servingSize} onChange={(e) => setForm({ ...form, servingSize: e.target.value })} /></div>
                <div className="pill-input-wrap"><input type="number" placeholder="Calories" required value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} /></div>
                <div className="pill-input-wrap"><input type="number" placeholder="Protein (g)" required value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} /></div>
              </div>
              <div className="form-grid-3">
                <div className="pill-input-wrap"><input type="number" placeholder="Carbs (g)" required value={form.carbs} onChange={(e) => setForm({ ...form, carbs: e.target.value })} /></div>
                <div className="pill-input-wrap"><input type="number" placeholder="Fats (g)" required value={form.fats} onChange={(e) => setForm({ ...form, fats: e.target.value })} /></div>
                <div className="pill-input-wrap"><input type="number" placeholder="Fiber (g)" required value={form.fiber} onChange={(e) => setForm({ ...form, fiber: e.target.value })} /></div>
              </div>
              <button type="submit" className="gradient-pill-btn">{editingFood ? "Update Food" : "Save Food"}</button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
