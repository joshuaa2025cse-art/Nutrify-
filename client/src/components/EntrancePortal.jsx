import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import BrandLogo from "./BrandLogo";

export default function EntrancePortal({ open, mode = "boot", user = null }) {
  const isUnlock = mode === "unlock" && user;
  const avatarSrc =
    user?.avatar || (user?.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg");

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={`portal-${mode}`}
          className="entrance-portal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.06, filter: "blur(10px)" }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Ambient Portal Glow */}
          <motion.div
            className="portal-center-glow"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.6, 1.25, 1], opacity: [0, 0.85, 0.55] }}
            transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
          />

          <div className="logo-splash-center" style={{ width: 196, height: 196 }}>
            {/* Dual Expanding Shockwave Rings */}
            <motion.span
              className="logo-shockwave"
              initial={{ scale: 0.35, opacity: 0.95 }}
              animate={{ scale: 2.35, opacity: 0 }}
              transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.span
              className="logo-shockwave"
              style={{ borderColor: "rgba(45, 212, 191, 0.65)" }}
              initial={{ scale: 0.3, opacity: 0.85 }}
              animate={{ scale: 1.95, opacity: 0 }}
              transition={{ duration: 1.05, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Orbiting Halo */}
            <motion.div
              className="portal-orbit-halo"
              animate={{ rotate: 360 }}
              transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
            />

            {isUnlock ? (
              <motion.div
                className="avatar-ring portal-avatar-ring"
                initial={{ scale: 0.45, opacity: 0, rotate: -14 }}
                animate={{ scale: [0.45, 1.12, 1], opacity: 1, rotate: 0 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <img
                  src={avatarSrc}
                  alt={user.name || "User"}
                  className="avatar-img"
                  style={{ width: 96, height: 96 }}
                />
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 0.45, opacity: 0, rotate: -18 }}
                animate={{ scale: [0.45, 1.15, 1], opacity: 1, rotate: [ -18, 6, 0 ] }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <BrandLogo size={96} showWordmark={false} />
              </motion.div>
            )}
          </div>

          {isUnlock ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16, duration: 0.4 }}
              style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}
            >
              <span className="role-pill">{user.role} Access Granted</span>
              <h2 className="logo-splash-title" style={{ fontSize: 28 }}>
                Welcome, {user.name}
              </h2>
              <p className="muted-sub">
                Syncing daily calories, macro targets &amp; live analytics...
              </p>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.45 }}
              style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}
            >
              <motion.div
                className="logo-splash-title"
                initial={{ letterSpacing: "0.38em" }}
                animate={{ letterSpacing: "0.1em" }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                NUTRIFY
              </motion.div>
              <p className="muted-sub" style={{ letterSpacing: "0.16em", textTransform: "uppercase", fontSize: 11 }}>
                Living Nutrition OS
              </p>
            </motion.div>
          )}

          <div className="logo-refresh-track" style={{ width: 240 }}>
            <motion.div
              className="logo-refresh-fill"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: isUnlock ? 1.0 : 0.78, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
