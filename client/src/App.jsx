import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { apiRequest, clearStoredTokens, getStoredTokens } from "./api/client";
import { I18N } from "./i18n";
import AuthView from "./components/AuthView";
import Sidebar from "./components/Sidebar";
import OverviewTab from "./components/OverviewTab";
import FoodsTab from "./components/FoodsTab";
import ProgressTab from "./components/ProgressTab";
import ProfileTab from "./components/ProfileTab";
import AdminTab from "./components/AdminTab";
import AnimatedFoodBackdrop from "./components/AnimatedFoodBackdrop";
import EntrancePortal from "./components/EntrancePortal";
import ErrorBoundary from "./components/ErrorBoundary";
import { AddFoodModal, ContactModal, FoodDetailModal } from "./components/Modals";

const TAB_META = {
  overview: { title: "Nutrition Overview", sub: "Real-time calories, macros, and weekly progress" },
  foods: { title: "Food Catalog", sub: "Explore foods, micronutrients, and quick-log meals" },
  progress: { title: "Body & Progress", sub: "Track weight trends, BMI, and daily hydration logs" },
  profile: { title: "Profile & Security", sub: "Customize nutrition goals, language, and password" },
  admin: { title: "Super Admin Console", sub: "System metrics, user permissions, and support tickets" }
};

export default function App() {
  const [user, setUser] = useState(null);
  const [language, setLanguage] = useState("en");
  const [portalMode, setPortalMode] = useState("user");
  const [activeTab, setActiveTab] = useState("overview");
  const [bootSplashOpen, setBootSplashOpen] = useState(true);
  const [unlockPortalUser, setUnlockPortalUser] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [categoryRange, setCategoryRange] = useState("7d");

  const [summary, setSummary] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [categories, setCategories] = useState([]);
  const [dailyReport, setDailyReport] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [recipes, setRecipes] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [foods, setFoods] = useState([]);

  const [contactOpen, setContactOpen] = useState(false);
  const [inspectedFood, setInspectedFood] = useState(null);
  const [addFoodOpen, setAddFoodOpen] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = "error") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const fetchOverviewData = useCallback(async (dateStr = selectedDate, rangeStr = categoryRange) => {
    const [sumRes, weekRes, catRes, reportRes, recRes, recipeRes, trackRes] = await Promise.all([
      apiRequest(`/api/analytics/summary?date=${dateStr}`),
      apiRequest(`/api/analytics/weekly?date=${dateStr}`),
      apiRequest(`/api/analytics/categories?range=${rangeStr}&date=${dateStr}`),
      apiRequest(`/api/analytics/daily-report?date=${dateStr}`),
      apiRequest(`/api/analytics/recommendations?date=${dateStr}`),
      apiRequest("/api/recipes"),
      apiRequest(`/api/tracks?date=${dateStr}`)
    ]);
    setSummary(sumRes);
    setWeekly(weekRes);
    setCategories(catRes.categories || []);
    setDailyReport(reportRes);
    setRecommendations(recRes);
    setRecipes(recipeRes.items || []);
    setTracks(trackRes.items || []);
  }, [selectedDate, categoryRange]);

  const fetchQuickFoods = useCallback(async (search = "") => {
    const q = search ? `?search=${encodeURIComponent(search)}&limit=60` : "?limit=60";
    const res = await apiRequest(`/api/foods${q}`);
    setFoods(res.items || []);
  }, []);

  const bootstrapSession = useCallback(async (preferredTab, authenticatedUser = null) => {
    const { token } = getStoredTokens();
    if (!token) return;
    try {
      if (authenticatedUser) {
        setUnlockPortalUser(authenticatedUser);
      }
      const me = await apiRequest("/api/auth/me");
      if (authenticatedUser) {
        await new Promise((resolve) => setTimeout(resolve, 950));
      }
      setUser(me.user);
      if (me.user.language) setLanguage(me.user.language);
      if (preferredTab && (preferredTab !== "admin" || me.user.role === "admin")) {
        setActiveTab(preferredTab);
      }
      await Promise.all([fetchOverviewData(), fetchQuickFoods()]);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setUnlockPortalUser(null);
    }
  }, [fetchOverviewData, fetchQuickFoods]);

  useEffect(() => {
    const timer = setTimeout(() => setBootSplashOpen(false), 850);
    bootstrapSession();
    return () => clearTimeout(timer);
  }, [bootstrapSession]);

  useEffect(() => {
    if (user) {
      fetchOverviewData(selectedDate, categoryRange).catch((err) => notify(err.message));
    }
  }, [user, selectedDate, categoryRange, fetchOverviewData, notify]);

  async function handleLogout() {
    const { refreshToken } = getStoredTokens();
    await apiRequest("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken })
    }).catch(() => {});
    clearStoredTokens();
    setUser(null);
    setActiveTab("overview");
    notify("Signed out", "success");
  }

  const meta = TAB_META[activeTab] || TAB_META.overview;
  const t = I18N[language] || I18N.en;

  return (
    <>
      <AnimatedFoodBackdrop isWorkspace={Boolean(user)} portalMode={portalMode} />

      {/* Choreographed Boot Splash & Post-Login Unlock Portal */}
      <EntrancePortal open={Boolean(unlockPortalUser)} mode="unlock" user={unlockPortalUser} />
      <EntrancePortal open={!user && !unlockPortalUser && bootSplashOpen} mode="boot" />

      <AnimatePresence mode="wait">
        {!user ? (
          <motion.div
            key="auth-stage"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 1.03, filter: "blur(8px)" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <AuthView
              language={language}
              onLanguageChange={setLanguage}
              portalMode={portalMode}
              onPortalChange={setPortalMode}
              onAuthenticated={(tab, authUser) => bootstrapSession(tab, authUser)}
              onOpenContact={() => setContactOpen(true)}
              notify={notify}
            />
          </motion.div>
        ) : (
          <motion.section
            key="workspace-stage"
            className="app-shell"
            initial={{ opacity: 0, scale: 0.94, y: 18, filter: "blur(10px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.97, filter: "blur(8px)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
          <Sidebar
            user={user}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onLogout={handleLogout}
            language={language}
          />

          <div className="main-stage">
            <header className="topbar-glass">
              <div className="topbar-title" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="avatar-ring">
                  <img
                    src={user?.avatar || (user?.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg")}
                    alt={user?.name}
                    className="avatar-img avatar-md"
                  />
                </span>
                <div>
                  <h2>{meta.title}</h2>
                  <p>{meta.sub}</p>
                </div>
              </div>
              <div className="topbar-actions">
                <input
                  type="date"
                  className="date-pill-input"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || new Date().toISOString().slice(0, 10))}
                  aria-label="Selected date"
                />
                <button type="button" className="outline-pill-btn" onClick={() => setContactOpen(true)}>
                  {t.contactUs}
                </button>
              </div>
            </header>

            <ErrorBoundary>
            <AnimatePresence mode="wait">
              {activeTab === "overview" && (
                <OverviewTab
                  key="overview"
                  summary={summary}
                  weekly={weekly}
                  categories={categories}
                  dailyReport={dailyReport}
                  recommendations={recommendations}
                  recipes={recipes}
                  tracks={tracks}
                  foods={foods}
                  selectedDate={selectedDate}
                  categoryRange={categoryRange}
                  onSelectDate={setSelectedDate}
                  onChangeRange={setCategoryRange}
                  onFilterFoods={(q) => fetchQuickFoods(q).catch(() => {})}
                  onInspectFood={setInspectedFood}
                  onRefresh={() => fetchOverviewData()}
                  notify={notify}
                />
              )}

              {activeTab === "foods" && (
                <FoodsTab
                  key="foods"
                  user={user}
                  onInspectFood={setInspectedFood}
                  onOpenAddFood={() => {
                    setEditingFood(null);
                    setAddFoodOpen(true);
                  }}
                  onEditFood={(food) => {
                    setEditingFood(food);
                    setAddFoodOpen(true);
                  }}
                  onRefreshAll={() => fetchQuickFoods()}
                  notify={notify}
                />
              )}

              {activeTab === "progress" && (
                <ProgressTab
                  key="progress"
                  user={user}
                  selectedDate={selectedDate}
                  onRefreshOverview={() => fetchOverviewData()}
                  notify={notify}
                />
              )}

              {activeTab === "profile" && (
                <ProfileTab
                  key="profile"
                  user={user}
                  onProfileSaved={(updated) => {
                    setUser(updated);
                    fetchOverviewData();
                  }}
                  onLanguageChange={setLanguage}
                  notify={notify}
                />
              )}

              {activeTab === "admin" && user.role === "admin" && (
                <AdminTab key="admin" onRefreshAll={() => fetchQuickFoods()} notify={notify} />
              )}
            </AnimatePresence>
            </ErrorBoundary>
          </div>
          </motion.section>
        )}
      </AnimatePresence>

      <ContactModal open={contactOpen} user={user} onClose={() => setContactOpen(false)} notify={notify} />
      <FoodDetailModal
        food={inspectedFood}
        summary={summary}
        selectedDate={selectedDate}
        onClose={() => setInspectedFood(null)}
        onLogged={() => fetchOverviewData()}
        notify={notify}
      />
      <AddFoodModal
        open={addFoodOpen}
        editingFood={editingFood}
        onClose={() => {
          setAddFoodOpen(false);
          setEditingFood(null);
        }}
        onSaved={() => {
          fetchQuickFoods();
          setActiveTab("foods");
        }}
        notify={notify}
      />

      <div className="toast-stack" aria-live="polite">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              className={`toast-item ${toast.type === "success" ? "success" : ""}`}
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
            >
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
