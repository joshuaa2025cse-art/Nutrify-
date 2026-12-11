const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

test("React SSR smoke test: all major components render without runtime ReferenceError", async () => {
    const clientRoot = path.join(__dirname, "../client");
    const viteMod = await import(pathToFileURL(path.join(clientRoot, "node_modules/vite/dist/node/index.js")).href);
    const reactMod = await import(pathToFileURL(path.join(clientRoot, "node_modules/react/index.js")).href);
    const rdsMod = await import(pathToFileURL(path.join(clientRoot, "node_modules/react-dom/server.js")).href);

    const React = reactMod.default || reactMod;
    const { renderToString } = rdsMod;

    const vite = await viteMod.createServer({
        root: clientRoot,
        server: { middlewareMode: true },
        appType: "custom",
        logLevel: "silent"
    });

    try {
        globalThis.localStorage = { getItem: () => "", setItem: () => {}, removeItem: () => {} };

        const { default: App } = await vite.ssrLoadModule("/src/App.jsx");
        const { default: Sidebar } = await vite.ssrLoadModule("/src/components/Sidebar.jsx");
        const { default: OverviewTab } = await vite.ssrLoadModule("/src/components/OverviewTab.jsx");
        const { default: FoodsTab } = await vite.ssrLoadModule("/src/components/FoodsTab.jsx");
        const { default: ProgressTab } = await vite.ssrLoadModule("/src/components/ProgressTab.jsx");
        const { default: ProfileTab } = await vite.ssrLoadModule("/src/components/ProfileTab.jsx");
        const { default: AdminTab } = await vite.ssrLoadModule("/src/components/AdminTab.jsx");
        const { default: AnimatedFoodBackdrop } = await vite.ssrLoadModule("/src/components/AnimatedFoodBackdrop.jsx");
        const { default: BrandLogo } = await vite.ssrLoadModule("/src/components/BrandLogo.jsx");
        const { default: EntrancePortal } = await vite.ssrLoadModule("/src/components/EntrancePortal.jsx");
        const { default: ErrorBoundary } = await vite.ssrLoadModule("/src/components/ErrorBoundary.jsx");

        const noop = () => {};
        const mockUser = { name: "Admin", email: "admin@nutrify.app", role: "admin", bmi: 22.8, bmiCategory: "Normal" };

        const renders = [
            renderToString(React.createElement(App)),
            renderToString(React.createElement(BrandLogo, { size: 36, subtitle: "Nutrition OS" })),
            renderToString(React.createElement(EntrancePortal, { open: true, mode: "unlock", user: mockUser })),
            renderToString(React.createElement(AnimatedFoodBackdrop, { isWorkspace: true })),
            renderToString(React.createElement(ErrorBoundary, null, React.createElement("div", null, "OK"))),
            renderToString(React.createElement(Sidebar, { user: mockUser, activeTab: "overview", onSelectTab: noop, onLogout: noop, language: "en" })),
            renderToString(React.createElement(OverviewTab, {
                summary: { totals: {}, mealBreakdown: {}, water: {} },
                weekly: { days: [] },
                categories: [],
                dailyReport: { totals: {}, micronutrients: {}, insights: [] },
                recommendations: { recommendations: [] },
                recipes: [],
                tracks: [],
                foods: [],
                selectedDate: "2026-12-10",
                categoryRange: "7d",
                onSelectDate: noop,
                onChangeRange: noop,
                onFilterFoods: noop,
                onInspectFood: noop,
                onRefresh: noop,
                notify: noop
            })),
            renderToString(React.createElement(FoodsTab, { user: mockUser, onInspectFood: noop, onOpenAddFood: noop, onEditFood: noop, onRefreshAll: noop, notify: noop })),
            renderToString(React.createElement(ProgressTab, { user: mockUser, selectedDate: "2026-12-10", onRefreshOverview: noop, notify: noop })),
            renderToString(React.createElement(ProfileTab, { user: mockUser, onProfileSaved: noop, onLanguageChange: noop, notify: noop })),
            renderToString(React.createElement(AdminTab, { onRefreshAll: noop, notify: noop }))
        ];

        for (const html of renders) {
            assert.ok(typeof html === "string" && html.length > 10);
        }
    } finally {
        await vite.close();
    }
});
