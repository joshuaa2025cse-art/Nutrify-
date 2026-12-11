import React from "react";
import { motion } from "framer-motion";

export default function BrandLogo({ size = 34, showWordmark = true, subtitle = "", onClick, title }) {
  const interactive = typeof onClick === "function";

  return (
    <motion.div
      className={`brand-lockup ${interactive ? "brand-clickable" : ""}`}
      onClick={onClick}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      title={title || (interactive ? "Click to refresh Nutrition OS" : undefined)}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      whileTap={interactive ? { scale: 0.94 } : undefined}
    >
      <motion.div
        className="brand-emblem-wrap"
        style={{ width: size, height: size }}
        whileHover={{ scale: 1.09, rotate: 8 }}
        transition={{ type: "spring", stiffness: 320, damping: 18 }}
      >
        <svg viewBox="0 0 120 120" width={size} height={size} aria-label="Nutrify Emblem">
          <defs>
            <linearGradient id="logoRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF5E3A" />
              <stop offset="52%" stopColor="#FF2A6D" />
              <stop offset="100%" stopColor="#2dd4bf" />
            </linearGradient>
            <linearGradient id="logoLeafGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff6b35" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="30" fill="#171412" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
          <motion.circle
            cx="60"
            cy="60"
            r="42"
            fill="none"
            stroke="url(#logoRingGrad)"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeDasharray="232 32"
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
            style={{ originX: "60px", originY: "60px" }}
          />
          <circle cx="91" cy="31" r="4.5" fill="#2dd4bf" />
          <path d="M41 79 V43 L62 67 V41" fill="none" stroke="#f7f5f2" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M62 44 C73 36, 84 41, 82 54 C74 60, 65 56, 62 44 Z" fill="url(#logoLeafGrad)" />
          <path d="M62 79 V62" fill="none" stroke="#2dd4bf" strokeWidth="6.5" strokeLinecap="round" />
        </svg>
      </motion.div>

      {showWordmark && (
        <div>
          <span className="brand-name" style={{ display: "block", lineHeight: 1.05 }}>Nutrify</span>
          {subtitle && <span className="brand-sub">{subtitle}</span>}
        </div>
      )}
    </motion.div>
  );
}
