import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  LogIn,
  Search,
  Settings,
  Shield,
  User,
  UserPlus
} from "lucide-react";
import { apiRequest, storeTokens } from "../api/client";
import { I18N } from "../i18n";
import BrandLogo from "./BrandLogo";

const PREVIEW_BARS = [
  { day: "Mon", h: 38, kcal: 245, p: 16, c: 29, f: 7 },
  { day: "Tue", h: 58, kcal: 340, p: 24, c: 38, f: 10 },
  { day: "Wed", h: 45, kcal: 280, p: 19, c: 32, f: 8 },
  { day: "Thu", h: 82, kcal: 460, p: 36, c: 44, f: 14 },
  { day: "Fri", h: 49, kcal: 305, p: 21, c: 35, f: 9 },
  { day: "Sat", h: 67, kcal: 390, p: 29, c: 41, f: 12 },
  { day: "Sun", h: 34, kcal: 215, p: 15, c: 25, f: 6 }
];

const SHOWCASE_SLIDES = [
  { title: "Indian Dishes", val: 320, img: "/images/food-pulao.jpg" },
  { title: "High Protein", val: 285, img: "/images/food-chicken.jpg" },
  { title: "Fresh Fruits", val: 215, img: "/images/food-berries.jpg" }
];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "hi", label: "Hindi" },
  { code: "es", label: "Spanish" }
];

export default function AuthView({
  language,
  onLanguageChange,
  portalMode = "user",
  onPortalChange,
  onAuthenticated,
  onOpenContact,
  notify
}) {
  const [mode, setMode] = useState("signin");
  const [showPw, setShowPw] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [displayKcal, setDisplayKcal] = useState(320);
  const [hoveredBar, setHoveredBar] = useState(null);
  const [ctaPhase, setCtaPhase] = useState("idle"); // "idle" | "loading" | "success"
  const [langOpen, setLangOpen] = useState(false);
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [isLogoRefreshing, setIsLogoRefreshing] = useState(false);

  // Sign In
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Sign Up
  const [reg, setReg] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    age: "",
    height: "",
    weight: "",
    gender: "other",
    goal: "maintain"
  });

  // Forgot / Reset
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [resetStepVisible, setResetStepVisible] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");

  // 3D Phone Parallax Springs
  const rotX = useSpring(useMotionValue(0), { stiffness: 160, damping: 20 });
  const rotY = useSpring(useMotionValue(8), { stiffness: 160, damping: 20 });
  const rotZ = useSpring(useMotionValue(-8), { stiffness: 160, damping: 20 });

  // Count-up animation for active phone metric (320.00 kcal on load or logo refresh)
  useEffect(() => {
    const target = SHOWCASE_SLIDES[slideIndex].val;
    const startVal = slideIndex === 0 ? 0 : displayKcal;
    const duration = 750;
    let rafId;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayKcal(startVal + (target - startVal) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    }
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [slideIndex, refreshSeq]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 3600);
    return () => clearInterval(timer);
  }, []);

  const t = I18N[language] || I18N.en;

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    rotX.set(-y * 14);
    rotY.set(8 + x * 18);
    rotZ.set(-8 + x * 6);
  }

  function handleMouseLeave() {
    rotX.set(0);
    rotY.set(8);
    rotZ.set(-8);
  }

  function switchPortal(nextPortal) {
    if (onPortalChange) onPortalChange(nextPortal);
    if (nextPortal === "admin" && !identifier) {
      setIdentifier("admin@nutrify.app");
    } else if (nextPortal === "user" && identifier === "admin@nutrify.app") {
      setIdentifier("");
    }
  }

  async function handleSignIn(e) {
    e.preventDefault();
    if (ctaPhase !== "idle") return;
    setCtaPhase("loading");
    try {
      const res = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), password })
      });
      storeTokens(res.token, res.refreshToken);
      setCtaPhase("success");
      notify(
        res.user?.role === "admin" ? "Signed in to Super Admin Console" : "Welcome back to Nutrify",
        "success"
      );
      setTimeout(() => {
        onAuthenticated(
          res.user?.role === "admin" && portalMode === "admin" ? "admin" : "overview",
          res.user
        );
      }, 360);
    } catch (err) {
      setCtaPhase("idle");
      notify(err.message);
    }
  }

  async function handleSignUp(e) {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: reg.name.trim(),
          username: reg.username.trim() || undefined,
          email: reg.email.trim(),
          password: reg.password,
          age: Number(reg.age),
          height: Number(reg.height),
          weight: Number(reg.weight),
          gender: reg.gender,
          goal: reg.goal,
          language
        })
      });
      storeTokens(res.token, res.refreshToken);
      notify("Account created!", "success");
      onAuthenticated("overview", res.user);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleRequestReset(e) {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier: forgotIdentifier.trim() })
      });
      setResetStepVisible(true);
      if (res.resetToken) setResetToken(res.resetToken);
      notify(res.message, "success");
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleConfirmReset() {
    try {
      const res = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: resetToken.trim(), newPassword: resetNewPassword })
      });
      notify(res.message, "success");
      setMode("signin");
      setResetStepVisible(false);
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleCheckHealth() {
    try {
      const h = await apiRequest("/api/health");
      notify(`API ${h.status.toUpperCase()} · DB: ${h.database}`, "success");
    } catch (err) {
      notify(err.message);
    }
  }

  function handleLogoRefresh() {
    if (isLogoRefreshing) return;
    setIsLogoRefreshing(true);
    setTimeout(() => {
      setMode("signin");
      setCtaPhase("idle");
      setSlideIndex(0);
      setDisplayKcal(0);
      setIdentifier("");
      setPassword("");
      setResetStepVisible(false);
      setLangOpen(false);
      setRefreshSeq((s) => s + 1);
    }, 520);
    setTimeout(() => {
      setIsLogoRefreshing(false);
      notify("Nutrify Nutrition OS refreshed", "success");
    }, 980);
  }

  const activeSlide = SHOWCASE_SLIDES[slideIndex];
  const currentLangLabel = LANGUAGES.find((l) => l.code === language)?.label || "English";

  return (
    <main className="auth-stage">
      {/* Full-Screen Super Logo Refresh Splash */}
      <AnimatePresence>
        {isLogoRefreshing && (
          <motion.div
            className="logo-refresh-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="logo-splash-center">
              <motion.span
                className="logo-shockwave"
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2.3, opacity: 0 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.span
                className="logo-shockwave"
                style={{ borderColor: "rgba(45, 212, 191, 0.55)" }}
                initial={{ scale: 0.3, opacity: 0.85 }}
                animate={{ scale: 1.9, opacity: 0 }}
                transition={{ duration: 0.85, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.div
                initial={{ scale: 0.45, rotate: -18, opacity: 0 }}
                animate={{ scale: [0.45, 1.14, 1], rotate: [-18, 6, 0], opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <BrandLogo size={92} showWordmark={false} />
              </motion.div>
            </div>

            <motion.div
              className="logo-splash-title"
              initial={{ opacity: 0, letterSpacing: "0.35em", y: 8 }}
              animate={{ opacity: 1, letterSpacing: "0.08em", y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 }}
            >
              NUTRIFY
            </motion.div>
            <motion.p
              className="muted-sub"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              Refreshing Nutrition OS...
            </motion.p>
            <div className="logo-refresh-track">
              <motion.div
                className="logo-refresh-fill"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 0.82, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        key={refreshSeq}
        className="split-card"
        style={{ position: "relative", zIndex: 2 }}
        initial={{ opacity: 0, y: 26, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -18, scale: 0.97 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Left Dark Showcase */}
        <section className="showcase-panel" onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
          <div className="ring-orbit ring-outer" />
          <div className="ring-orbit ring-inner" />

          <p className="showcase-tagline">
            <span className="live-dot" />
            <span>{t.tagline}</span>
          </p>

          <motion.h1
            className="showcase-title"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.6 }}
          >
            {t.heroTitle}
            <br />
            {t.heroTitleLine2}
          </motion.h1>

          <div className="phone-stage">
            <motion.div
              className="phone-frame"
              style={{ rotateX: rotX, rotateY: rotY, rotateZ: rotZ, y: 24 }}
              whileHover={{ scale: 1.03 }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
            >
              <div className="phone-notch" />
              <div className="phone-screen">
                <div className="phone-top-card">
                  <div className="phone-date-row" style={{ alignItems: "center" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <img
                        src={portalMode === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg"}
                        alt="Profile"
                        className="avatar-img"
                        style={{ width: 18, height: 18 }}
                      />
                      <span>{portalMode === "admin" ? "Admin Live" : "Mon – Sun Live"}</span>
                    </span>
                    <span className="phone-unit-badge">kcal</span>
                  </div>

                  <div
                    className="phone-metric-big"
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
                  >
                    <span>{displayKcal.toFixed(2)}</span>
                    <AnimatePresence mode="wait">
                      <motion.img
                        key={activeSlide.title}
                        src={activeSlide.img}
                        alt={activeSlide.title}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.3 }}
                        style={{ width: 32, height: 32, borderRadius: 10, objectFit: "cover" }}
                      />
                    </AnimatePresence>
                  </div>

                  <div className="phone-bars">
                    {PREVIEW_BARS.map((bar, idx) => (
                      <div
                        className="p-bar-col"
                        key={bar.day}
                        onMouseEnter={() => setHoveredBar(bar)}
                        onMouseLeave={() => setHoveredBar(null)}
                      >
                        <AnimatePresence>
                          {hoveredBar?.day === bar.day && (
                            <motion.div
                              className="phone-bar-tooltip"
                              initial={{ opacity: 0, y: 4, scale: 0.92 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 4, scale: 0.92 }}
                              transition={{ duration: 0.16 }}
                            >
                              {bar.kcal} kcal &middot; P{bar.p}g C{bar.c}g
                            </motion.div>
                          )}
                        </AnimatePresence>
                        <div className="p-bar-track">
                          <motion.div
                            className="p-bar-fill"
                            initial={{ height: "0%" }}
                            animate={{ height: `${bar.h}%` }}
                            transition={{
                              type: "spring",
                              stiffness: 220,
                              damping: 20,
                              delay: 0.2 + idx * 0.06
                            }}
                          />
                        </div>
                        <span>{bar.day}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="phone-bottom-section">
                  <div className="phone-cat-header">
                    <span>{t.categoryLabel}</span>
                    <Search size={11} />
                  </div>
                  <div className="phone-cat-grid">
                    <div className="phone-cat-card">
                      <img src="/images/food-pulao.jpg" alt="Indian" style={{ width: "100%", height: 28, objectFit: "cover", borderRadius: 7, marginBottom: 4 }} />
                      <div className="phone-cat-val">285.00</div>
                      <div className="phone-cat-name">Indian</div>
                    </div>
                    <div className="phone-cat-card featured">
                      <img src="/images/food-chicken.jpg" alt="Protein" style={{ width: "100%", height: 28, objectFit: "cover", borderRadius: 7, marginBottom: 4 }} />
                      <div className="phone-cat-val">950.00</div>
                      <div className="phone-cat-name">Protein</div>
                    </div>
                    <div className="phone-cat-card">
                      <img src="/images/food-berries.jpg" alt="Fruits" style={{ width: "100%", height: 28, objectFit: "cover", borderRadius: 7, marginBottom: 4 }} />
                      <div className="phone-cat-val">50.00</div>
                      <div className="phone-cat-name">Fruits</div>
                    </div>
                  </div>
                  <div className="phone-dock">
                    <span>&#9679;</span>
                    <span>&#9635;</span>
                    <BrandLogo size={18} showWordmark={false} />
                    <span>&#9776;</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          <motion.button
            type="button"
            className="a11y-badge"
            onClick={handleCheckHealth}
            title="Check API Health"
            whileHover={{ rotate: 90, scale: 1.08 }}
            whileTap={{ rotate: 180, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 320, damping: 20 }}
          >
            <Settings size={15} />
          </motion.button>
        </section>

        {/* Right Form Panel */}
        <section className="form-panel">
          <header className="form-header">
            <BrandLogo size={36} subtitle="Nutrition OS" onClick={handleLogoRefresh} title="Click logo to refresh" />
            <motion.button
              type="button"
              className="signup-trace-btn"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
            >
              <UserPlus size={14} />
              <span>{mode === "signup" ? t.signIn : t.signUp}</span>
            </motion.button>
          </header>

          <div className="form-center-box" style={{ perspective: 1000 }}>
            <AnimatePresence mode="wait">
              {mode === "signin" && (
                <motion.form
                  key="signin"
                  className="auth-form"
                  onSubmit={handleSignIn}
                  initial={{ opacity: 0, x: -24, rotateY: -6 }}
                  animate={{ opacity: 1, x: 0, rotateY: 0 }}
                  exit={{ opacity: 0, x: 24, rotateY: 6 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="portal-switch">
                    <button
                      type="button"
                      className={`portal-tab ${portalMode === "user" ? "active" : ""}`}
                      onClick={() => switchPortal("user")}
                    >
                      {portalMode === "user" && (
                        <motion.span
                          layoutId="portalBg"
                          className="portal-tab-bg"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        />
                      )}
                      <User size={13} />
                      <span>User Login</span>
                    </button>
                    <button
                      type="button"
                      className={`portal-tab ${portalMode === "admin" ? "active" : ""}`}
                      onClick={() => switchPortal("admin")}
                    >
                      {portalMode === "admin" && (
                        <motion.span
                          layoutId="portalBg"
                          className="portal-tab-bg"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        />
                      )}
                      <Shield size={13} />
                      <span>Admin Portal</span>
                    </button>
                  </div>

                  {/* Animated Heading & Subtitle Crossfade on Portal Switch */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={portalMode}
                      initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      style={{ display: "flex", flexDirection: "column", gap: 6 }}
                    >
                      <h2 className="form-title">{portalMode === "admin" ? "Admin Access" : t.signIn}</h2>
                      <p className="form-sub">
                        {portalMode === "admin"
                          ? "Inspect registered users, roles, catalog foods, and support tickets."
                          : "Access your nutrition analytics, meal logs, and goals."}
                      </p>

                      {portalMode === "admin" && (
                        <div className="admin-hint-box">
                          <span>Admin ID: <strong>admin@nutrify.app</strong> or <strong>superadmin</strong></span>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  <div className="pill-input-wrap input-icon-wrap">
                    <span className="input-lead-icon"><User size={15} /></span>
                    <input
                      type="text"
                      placeholder="Email or Username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      autoComplete="username"
                      required
                    />
                  </div>

                  <div className="pill-input-wrap input-icon-wrap password-wrap">
                    <span className="input-lead-icon"><Lock size={15} /></span>
                    <input
                      type={showPw ? "text" : "password"}
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <motion.button
                      type="button"
                      className="eye-btn"
                      onClick={() => setShowPw((v) => !v)}
                      whileTap={{ scaleY: 0.25 }}
                      transition={{ duration: 0.14 }}
                      aria-label={showPw ? "Hide password" : "Show password"}
                    >
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={showPw ? "eye-off" : "eye-on"}
                          initial={{ opacity: 0, scaleY: 0.2 }}
                          animate={{ opacity: 1, scaleY: 1 }}
                          exit={{ opacity: 0, scaleY: 0.2 }}
                          transition={{ duration: 0.15 }}
                          style={{ display: "inline-flex" }}
                        >
                          {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                        </motion.span>
                      </AnimatePresence>
                    </motion.button>
                  </div>

                  <div>
                    <button type="button" className="forgot-expand-btn" onClick={() => setMode("forgot")}>
                      {t.forgotPassword}
                    </button>
                  </div>

                  {/* Multi-Stage Magnetic Primary CTA */}
                  <motion.button
                    type="submit"
                    className="gradient-pill-btn"
                    whileHover={ctaPhase === "idle" ? { y: -2 } : undefined}
                    whileTap={ctaPhase === "idle" ? { scale: 0.97 } : undefined}
                    disabled={ctaPhase !== "idle"}
                  >
                    {ctaPhase === "loading" && (
                      <motion.span
                        className="cta-ripple-ring"
                        initial={{ scale: 0.85, opacity: 0.8 }}
                        animate={{ scale: 1.18, opacity: 0 }}
                        transition={{ duration: 0.75, repeat: Infinity }}
                      />
                    )}
                    <AnimatePresence mode="wait">
                      {ctaPhase === "idle" && (
                        <motion.span
                          key="idle"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                        >
                          <LogIn size={16} />
                          <span>{portalMode === "admin" ? "Enter Admin Console" : t.signInBtn}</span>
                        </motion.span>
                      )}
                      {ctaPhase === "loading" && (
                        <motion.span
                          key="loading"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                        >
                          <motion.span
                            animate={{ rotate: 360 }}
                            transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                            style={{ display: "inline-flex" }}
                          >
                            <Loader2 size={17} />
                          </motion.span>
                          <span>Authenticating...</span>
                        </motion.span>
                      )}
                      {ctaPhase === "success" && (
                        <motion.span
                          key="success"
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1.05 }}
                          transition={{ type: "spring", stiffness: 400, damping: 18 }}
                          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                        >
                          <Check size={17} />
                          <span>Verified</span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </motion.form>
              )}

              {mode === "signup" && (
                <motion.form
                  key="signup"
                  className="auth-form"
                  onSubmit={handleSignUp}
                  initial={{ opacity: 0, x: 24, rotateY: 6 }}
                  animate={{ opacity: 1, x: 0, rotateY: 0 }}
                  exit={{ opacity: 0, x: -24, rotateY: -6 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                >
                  <h2 className="form-title">{t.signUp}</h2>

                  <div className="form-grid-2">
                    <div className="pill-input-wrap">
                      <input type="text" placeholder="Full Name" required minLength={3} value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} />
                    </div>
                    <div className="pill-input-wrap">
                      <input type="text" placeholder="Username" minLength={3} value={reg.username} onChange={(e) => setReg({ ...reg, username: e.target.value })} />
                    </div>
                  </div>

                  <div className="pill-input-wrap">
                    <input type="email" placeholder="Email Address" required value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} />
                  </div>

                  <div className="pill-input-wrap password-wrap">
                    <input type={showPw ? "text" : "password"} placeholder="Password (min 8 chars)" required minLength={8} value={reg.password} onChange={(e) => setReg({ ...reg, password: e.target.value })} />
                    <button type="button" className="eye-btn" onClick={() => setShowPw((v) => !v)}>
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  <div className="form-grid-3">
                    <div className="pill-input-wrap">
                      <input type="number" placeholder="Age" min={16} required value={reg.age} onChange={(e) => setReg({ ...reg, age: e.target.value })} />
                    </div>
                    <div className="pill-input-wrap">
                      <input type="number" placeholder="Height cm" min={80} required value={reg.height} onChange={(e) => setReg({ ...reg, height: e.target.value })} />
                    </div>
                    <div className="pill-input-wrap">
                      <input type="number" placeholder="Weight kg" min={20} required value={reg.weight} onChange={(e) => setReg({ ...reg, weight: e.target.value })} />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="pill-input-wrap">
                      <select value={reg.gender} onChange={(e) => setReg({ ...reg, gender: e.target.value })}>
                        <option value="other">Gender: Other</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </div>
                    <div className="pill-input-wrap">
                      <select value={reg.goal} onChange={(e) => setReg({ ...reg, goal: e.target.value })}>
                        <option value="maintain">Maintain Weight</option>
                        <option value="lose">Fat Loss</option>
                        <option value="gain">Muscle Gain</option>
                      </select>
                    </div>
                  </div>

                  <motion.button type="submit" className="gradient-pill-btn" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                    <UserPlus size={16} />
                    <span>Create Account</span>
                  </motion.button>
                </motion.form>
              )}

              {mode === "forgot" && (
                <motion.form
                  key="forgot"
                  className="auth-form"
                  onSubmit={handleRequestReset}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <h2 className="form-title">Reset Password</h2>
                  <p className="form-sub">Enter your email or username to generate a reset token.</p>

                  <div className="pill-input-wrap">
                    <input type="text" placeholder="Email or Username" required value={forgotIdentifier} onChange={(e) => setForgotIdentifier(e.target.value)} />
                  </div>

                  <motion.button type="submit" className="gradient-pill-btn" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                    Request Reset Token
                  </motion.button>

                  {resetStepVisible && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <div className="pill-input-wrap">
                        <input type="text" placeholder="Paste Reset Token" value={resetToken} onChange={(e) => setResetToken(e.target.value)} />
                      </div>
                      <div className="pill-input-wrap">
                        <input type="password" placeholder="New Password (min 8 chars)" minLength={8} value={resetNewPassword} onChange={(e) => setResetNewPassword(e.target.value)} />
                      </div>
                      <motion.button type="button" className="gradient-pill-btn" onClick={handleConfirmReset} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                        Set New Password
                      </motion.button>
                    </motion.div>
                  )}

                  <div>
                    <button type="button" className="forgot-expand-btn" onClick={() => setMode("signin")}>
                      Back to Sign In
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          <footer className="form-footer">
            <span>&copy; 2025-2026 Nutrify Inc.</span>
            <div className="footer-actions">
              <button type="button" className="forgot-expand-btn" style={{ color: "var(--text-secondary)", fontSize: 12 }} onClick={onOpenContact}>
                {t.contactUs}
              </button>

              {/* Animated Custom Language Dropdown */}
              <div className="lang-dropdown-wrap">
                <button type="button" className="lang-trigger-btn" onClick={() => setLangOpen((o) => !o)}>
                  <Globe size={12} />
                  <span>{currentLangLabel}</span>
                  <motion.span animate={{ rotate: langOpen ? 180 : 0 }} transition={{ duration: 0.2 }} style={{ display: "inline-flex" }}>
                    <ChevronDown size={12} />
                  </motion.span>
                </button>

                <AnimatePresence>
                  {langOpen && (
                    <motion.div
                      className="lang-menu-pop"
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.18 }}
                    >
                      {LANGUAGES.map((langItem, idx) => (
                        <motion.button
                          key={langItem.code}
                          type="button"
                          className={`lang-menu-item ${language === langItem.code ? "active" : ""}`}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.04 }}
                          onClick={() => {
                            onLanguageChange(langItem.code);
                            setLangOpen(false);
                          }}
                        >
                          {langItem.label}
                        </motion.button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </footer>
        </section>
      </motion.div>
    </main>
  );
}
