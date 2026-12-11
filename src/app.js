const fs = require("fs");
const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const foodRoutes = require("./routes/foodRoutes");
const trackRoutes = require("./routes/trackRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const progressRoutes = require("./routes/progressRoutes");
const recipeRoutes = require("./routes/recipeRoutes");
const contactRoutes = require("./routes/contactRoutes");
const adminRoutes = require("./routes/adminRoutes");
const legacyRoutes = require("./routes/legacyRoutes");
const { errorHandler } = require("./middleware/auth");

function createApp() {
    const app = express();
    app.set("trust proxy", 1);

    app.use(express.json({ limit: "2mb" }));
    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    imgSrc: ["'self'", "data:", "blob:", "https:"],
                    upgradeInsecureRequests: null
                }
            }
        })
    );
    app.use(cors());

    const uploadsDir = path.join(__dirname, "../uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    app.use("/uploads", express.static(uploadsDir));

    app.get("/api/health", (_req, res) => {
        const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
        const dbState = dbStates[mongoose.connection.readyState] || "unknown";
        res.status(200).json({
            status: "ok",
            service: "Nutrify Super Backend",
            version: "2.0.0",
            database: dbState,
            uptimeSeconds: Math.round(process.uptime())
        });
    });

    app.use("/api/auth", authRoutes);
    app.use("/api/foods", foodRoutes);
    app.use("/api/tracks", trackRoutes);
    app.use("/api/analytics", analyticsRoutes);
    app.use("/api/progress", progressRoutes);
    app.use("/api/recipes", recipeRoutes);
    app.use("/api/contact", contactRoutes);
    app.use("/api/admin", adminRoutes);

    // Backward-compatible legacy routes
    app.use("/", legacyRoutes);

    // Serve React production build (client/dist)
    const clientDistDir = path.join(__dirname, "../client/dist");
    if (fs.existsSync(clientDistDir)) {
        app.use(express.static(clientDistDir));
    }

    app.use("/api", (_req, res) => {
        res.status(404).json({ message: "API endpoint not found" });
    });

    app.get("/{*splat}", (req, res, next) => {
        if (req.path.startsWith("/api")) return next();
        const indexHtml = path.join(clientDistDir, "index.html");
        if (fs.existsSync(indexHtml)) {
            return res.sendFile(indexHtml);
        }
        return res.status(200).json({ message: "Nutrify API running. Run React client via npm run client:dev or npm run client:build." });
    });

    app.use(errorHandler);
    return app;
}

module.exports = { createApp };
