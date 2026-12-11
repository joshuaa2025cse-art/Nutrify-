import React, { useEffect } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

const ORBIT_FOOD_TILES = [
  // Left orbital arc
  { name: "Veg Pulao", kcal: "320 kcal", img: "/images/food-pulao.jpg", top: "9%", left: "3%", dx: 12, dy: -18, rot: -7, dur: 9.2, depth: 1.2 },
  { name: "Rolled Oats", kcal: "310 kcal", img: "/images/food-oats.jpg", top: "39%", left: "1.5%", dx: 16, dy: -14, rot: 5, dur: 11.4, depth: 0.9 },
  { name: "Paneer Tikka", kcal: "290 kcal", img: "/images/food-paneer.jpg", top: "71%", left: "3.5%", dx: 14, dy: 16, rot: 7, dur: 10.6, depth: 1.3 },
  // Right orbital arc
  { name: "Avocado Toast", kcal: "260 kcal", img: "/images/food-avocado.jpg", top: "8%", right: "3%", dx: -14, dy: 18, rot: 8, dur: 10.1, depth: 1.25 },
  { name: "Salmon Bowl", kcal: "390 kcal", img: "/images/food-salmon.jpg", top: "38%", right: "1.5%", dx: -16, dy: 14, rot: -6, dur: 11.8, depth: 0.95 },
  { name: "Berry Bowl", kcal: "215 kcal", img: "/images/food-berries.jpg", top: "69%", right: "3.5%", dx: -12, dy: -18, rot: -8, dur: 9.8, depth: 1.35 },
  // Inner peripheral accents (subtle in auth, visible in workspace gaps)
  { name: "Masala Dosa", kcal: "340 kcal", img: "/images/food-dosa.jpg", top: "4%", left: "24%", dx: 10, dy: 12, rot: -4, dur: 12.6, depth: 0.7 },
  { name: "Matcha Latte", kcal: "145 kcal", img: "/images/food-matcha.jpg", top: "81%", right: "25%", dx: -10, dy: -12, rot: 5, dur: 12.2, depth: 0.75 }
];

const ORBIT_FRUITS = [
  { emoji: "🍓", label: "Strawberry", top: "24%", left: "9.5%", dx: 10, dy: -14, dur: 8.4, depth: 1.1 },
  { emoji: "🫐", label: "Blueberry", top: "56%", left: "9%", dx: -9, dy: 14, dur: 9.3, depth: 1.0 },
  { emoji: "🥭", label: "Mango", top: "23%", right: "9.5%", dx: -12, dy: -14, dur: 8.8, depth: 1.15 },
  { emoji: "🥑", label: "Avocado", top: "55%", right: "9%", dx: 11, dy: 13, dur: 9.7, depth: 1.05 },
  { emoji: "🥝", label: "Kiwi", top: "86%", left: "16%", dx: 14, dy: -10, dur: 10.4, depth: 0.85 },
  { emoji: "🍊", label: "Citrus", top: "85%", right: "16%", dx: -14, dy: -10, dur: 10.1, depth: 0.85 }
];

export default function AnimatedFoodBackdrop({ isWorkspace = false, portalMode = "user" }) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const px = useSpring(rawX, { stiffness: 75, damping: 24 });
  const py = useSpring(rawY, { stiffness: 75, damping: 24 });

  useEffect(() => {
    function handleMouseMove(e) {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      rawX.set(nx * 24);
      rawY.set(ny * 20);
    }
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [rawX, rawY]);

  const isAdmin = !isWorkspace && portalMode === "admin";

  return (
    <div className="ambient-canvas" aria-hidden="true">
      <div className="ambient-grid" />

      {/* Breathing Radial Mesh Aurora Glows (14s loop, coral/magenta <-> amber/coral) */}
      <motion.div
        className="aurora-mesh aurora-top-left"
        animate={{
          x: [0, 42, -16, 0],
          y: [0, -28, 22, 0],
          scale: [1, 1.12, 0.96, 1],
          background: isAdmin
            ? "radial-gradient(circle, rgba(245, 158, 11, 0.16) 0%, rgba(255, 94, 58, 0.08) 45%, transparent 72%)"
            : "radial-gradient(circle, rgba(255, 94, 58, 0.12) 0%, rgba(255, 94, 58, 0.04) 48%, transparent 72%)"
        }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        className="aurora-mesh aurora-bottom-right"
        animate={{
          x: [0, -38, 20, 0],
          y: [0, 30, -18, 0],
          scale: [1, 1.15, 0.94, 1],
          background: isAdmin
            ? "radial-gradient(circle, rgba(255, 94, 58, 0.14) 0%, rgba(245, 158, 11, 0.05) 48%, transparent 72%)"
            : "radial-gradient(circle, rgba(255, 42, 109, 0.10) 0%, rgba(255, 42, 109, 0.04) 48%, transparent 72%)"
        }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      />

      {/* Concentric Radar / Macro Rings (60s linear infinite) */}
      <div className="radar-rings-stage">
        <div className="radar-ring radar-ring-1" />
        <div className="radar-ring radar-ring-2" />
        <div className="radar-ring radar-ring-3" />
      </div>

      {/* Living Nutrition Orbit Tiles */}
      <motion.div
        className={`bg-foods-layer ${isWorkspace ? "workspace-mode" : "auth-mode"}`}
        style={{ x: px, y: py }}
      >
        {ORBIT_FOOD_TILES.map((item, idx) => (
          <motion.div
            key={item.name}
            className="floating-food-card orbit-glass-tile"
            style={{ top: item.top, left: item.left, right: item.right }}
            initial={{ opacity: 0, scale: 0.85, rotate: item.rot }}
            animate={{
              opacity: isWorkspace ? [0.24, 0.38, 0.24] : [0.55, 0.78, 0.55],
              x: [0, item.dx * item.depth, 0],
              y: [0, item.dy * item.depth, 0],
              rotate: [item.rot, item.rot + 3.5, item.rot]
            }}
            whileHover={
              isWorkspace
                ? undefined
                : {
                    scale: 1.06,
                    opacity: 0.98,
                    y: -6,
                    transition: { type: "spring", stiffness: 320, damping: 20 }
                  }
            }
            transition={{
              duration: item.dur,
              delay: idx * 0.14,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <img src={item.img} alt={item.name} />
            <div className="floating-food-meta">
              <span>{item.name}</span>
              <span className="orbit-kcal-pill">{item.kcal}</span>
            </div>
          </motion.div>
        ))}

        {ORBIT_FRUITS.map((fruit, idx) => (
          <motion.div
            key={fruit.label}
            className="floating-fruit-badge"
            style={{ top: fruit.top, left: fruit.left, right: fruit.right }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: isWorkspace ? [0.28, 0.48, 0.28] : [0.5, 0.78, 0.5],
              x: [0, fruit.dx * fruit.depth, 0],
              y: [0, fruit.dy * fruit.depth, 0],
              rotate: [-6, 6, -6]
            }}
            whileHover={isWorkspace ? undefined : { scale: 1.09, opacity: 1 }}
            transition={{
              duration: fruit.dur,
              delay: idx * 0.2,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <span className="fruit-emoji">{fruit.emoji}</span>
            <span className="fruit-tag">{fruit.label}</span>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
