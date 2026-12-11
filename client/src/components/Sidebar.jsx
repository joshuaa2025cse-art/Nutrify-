import React from "react";
import { motion } from "framer-motion";
import { Activity, Flame, LogOut, Shield, User, Utensils } from "lucide-react";
import { I18N } from "../i18n";
import BrandLogo from "./BrandLogo";

export default function Sidebar({ user, activeTab, onSelectTab, onLogout, language }) {
  const t = I18N[language] || I18N.en;
  const navItems = [
    { id: "overview", label: t.navOverview, Icon: Flame },
    { id: "foods", label: t.navFoods, Icon: Utensils },
    { id: "progress", label: t.navProgress, Icon: Activity },
    { id: "profile", label: t.navProfile, Icon: User },
    ...(user?.role === "admin" ? [{ id: "admin", label: t.navAdmin, Icon: Shield }] : [])
  ];

  return (
    <motion.aside
      className="sidebar"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div>
        <BrandLogo size={36} subtitle="Nutrition OS" />

        <nav className="nav-stack">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                className={`nav-btn ${active ? "active" : ""}`}
                onClick={() => onSelectTab(id)}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavPill"
                    className="nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon size={17} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-user-card">
        <div className="user-badge-row">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="avatar-ring">
              <img
                src={user?.avatar || (user?.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg")}
                alt={user?.name || "Profile"}
                className="avatar-img avatar-md"
              />
            </span>
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>{user?.name}</strong>
              <span className="role-pill">{user?.role}</span>
            </div>
          </div>
        </div>
        <span className="muted-sub">{user?.email}</span>
        <button type="button" className="danger-pill-btn" onClick={onLogout}>
          <LogOut size={13} />
          <span>Sign Out</span>
        </button>
      </div>
    </motion.aside>
  );
}
