import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Upload } from "lucide-react";
import { apiRequest } from "../api/client";

const AVATAR_PRESETS = [
  { label: "User Athletic", url: "/images/avatar-user.jpg" },
  { label: "Admin Obsidian", url: "/images/avatar-admin.jpg" }
];

function resizeImageToDataUrl(file, maxSize = 360) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileTab({ user, onProfileSaved, onLanguageChange, notify }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    username: "",
    age: "",
    height: "",
    weight: "",
    gender: "other",
    activityLevel: "moderate",
    goal: "maintain",
    dailyCalorieGoal: "",
    dailyWaterGoalMl: 2500,
    language: "en",
    avatar: ""
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || "",
      username: user.username || "",
      age: user.age || "",
      height: user.height || "",
      weight: user.weight || "",
      gender: user.gender || "other",
      activityLevel: user.activityLevel || "moderate",
      goal: user.goal || "maintain",
      dailyCalorieGoal: user.dailyCalorieGoal || "",
      dailyWaterGoalMl: user.dailyWaterGoalMl || 2500,
      language: user.language || "en",
      avatar: user.avatar || (user.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg")
    });
  }, [user]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      const payload = {
        name: form.name.trim(),
        username: form.username.trim() || undefined,
        age: Number(form.age),
        height: Number(form.height),
        weight: Number(form.weight),
        gender: form.gender,
        activityLevel: form.activityLevel,
        goal: form.goal,
        dailyWaterGoalMl: Number(form.dailyWaterGoalMl) || 2500,
        language: form.language,
        avatar: form.avatar
      };
      if (form.dailyCalorieGoal) {
        payload.dailyCalorieGoal = Number(form.dailyCalorieGoal);
      }
      const res = await apiRequest("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload)
      });
      onLanguageChange(res.user.language || "en");
      onProfileSaved(res.user);
      notify("Profile & goals saved!", "success");
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      return notify("Please choose a PNG, JPG, or WebP image");
    }
    setUploading(true);
    try {
      const imageData = await resizeImageToDataUrl(file);
      const res = await apiRequest("/api/auth/avatar", {
        method: "POST",
        body: JSON.stringify({ imageData })
      });
      setForm((prev) => ({ ...prev, avatar: res.avatar }));
      onProfileSaved(res.user);
      notify("Profile picture uploaded!", "success");
    } catch (err) {
      notify(err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword("");
      setNewPassword("");
      notify(res.message, "success");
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
      <div className="bento-grid-equal">
        <div className="glass-card">
          <div className="card-header"><h3>Profile &amp; Nutrition Targets</h3></div>
          <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="avatar-picker-row">
              <span className="avatar-ring">
                <img
                  src={form.avatar || "/images/avatar-user.jpg"}
                  alt="Selected Avatar"
                  className="avatar-img avatar-lg"
                />
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span className="muted-sub">Choose Preset or Upload Your Own Picture</span>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      className={`avatar-option ${form.avatar === preset.url ? "selected" : ""}`}
                      onClick={() => setForm({ ...form, avatar: preset.url })}
                      title={preset.label}
                    >
                      <img src={preset.url} alt={preset.label} className="avatar-img avatar-md" />
                    </button>
                  ))}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: "none" }}
                    onChange={handleAvatarUpload}
                  />
                  <button
                    type="button"
                    className="outline-pill-btn"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>{uploading ? "Uploading..." : "Upload Picture"}</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="pill-input-wrap">
                <input type="text" placeholder="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="pill-input-wrap">
                <input type="text" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              </div>
            </div>
            <div className="form-grid-3">
              <div className="pill-input-wrap">
                <input type="number" placeholder="Age" required value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
              </div>
              <div className="pill-input-wrap">
                <input type="number" placeholder="Height cm" required value={form.height} onChange={(e) => setForm({ ...form, height: e.target.value })} />
              </div>
              <div className="pill-input-wrap">
                <input type="number" placeholder="Weight kg" required value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
              </div>
            </div>
            <div className="form-grid-3">
              <div className="pill-input-wrap">
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="other">Other</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div className="pill-input-wrap">
                <select value={form.activityLevel} onChange={(e) => setForm({ ...form, activityLevel: e.target.value })}>
                  <option value="sedentary">Sedentary</option>
                  <option value="light">Light</option>
                  <option value="moderate">Moderate</option>
                  <option value="active">Active</option>
                  <option value="very_active">Very Active</option>
                </select>
              </div>
              <div className="pill-input-wrap">
                <select value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>
                  <option value="lose">Fat Loss</option>
                  <option value="maintain">Maintain</option>
                  <option value="gain">Muscle Gain</option>
                </select>
              </div>
            </div>
            <div className="form-grid-3">
              <div className="pill-input-wrap">
                <input type="number" placeholder="Custom kcal goal" value={form.dailyCalorieGoal} onChange={(e) => setForm({ ...form, dailyCalorieGoal: e.target.value })} />
              </div>
              <div className="pill-input-wrap">
                <input type="number" placeholder="Water goal ml" value={form.dailyWaterGoalMl} onChange={(e) => setForm({ ...form, dailyWaterGoalMl: e.target.value })} />
              </div>
              <div className="pill-input-wrap">
                <select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                  <option value="hi">Hindi</option>
                  <option value="es">Spanish</option>
                </select>
              </div>
            </div>
            <button type="submit" className="gradient-pill-btn">Save Profile</button>
          </form>
        </div>

        <div className="glass-card">
          <div className="card-header"><h3>Security &amp; Password</h3></div>
          <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="pill-input-wrap">
              <input type="password" placeholder="Current Password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
            <div className="pill-input-wrap">
              <input type="password" placeholder="New Password (min 8 chars)" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <button type="submit" className="gradient-pill-btn">Update Password</button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}
