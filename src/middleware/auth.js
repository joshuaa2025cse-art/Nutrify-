const rateLimit = require("express-rate-limit");
const { verifyAccessToken } = require("../utils/tokens");

function authenticate(req, res, next) {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized User" });
    }

    const token = auth.slice(7).trim();
    if (!token) {
        return res.status(401).json({ message: "Unauthorized User" });
    }

    try {
        const decoded = verifyAccessToken(token);
        req.user = decoded;
        return next();
    } catch (_err) {
        return res.status(401).json({ message: "Invalid Token" });
    }
}

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({ message: "You are not authorized to access this endpoint" });
    }
    return next();
}

function requireSelfOrAdmin(paramName = "id") {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: "Unauthorized User" });
        }
        if (req.user.role === "admin" || String(req.user.id) === String(req.params[paramName])) {
            return next();
        }
        return res.status(403).json({ message: "Forbidden: cannot access another user's records" });
    };
}

const authLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: process.env.NODE_ENV === "test" ? 500 : 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Please Try After 5 Min" }
});

function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

function errorHandler(err, _req, res, _next) {
    if (err.name === "ValidationError") {
        const firstError = Object.values(err.errors)[0];
        return res.status(400).json({ message: firstError ? firstError.message : "Validation failed" });
    }
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || "field";
        return res.status(409).json({ message: `${field} already exists` });
    }
    if (err.name === "CastError") {
        return res.status(400).json({ message: "Invalid resource identifier" });
    }
    const status = err.statusCode || 500;
    return res.status(status).json({ message: err.message || "Internal Server Error" });
}

module.exports = {
    authenticate,
    requireAdmin,
    requireSelfOrAdmin,
    authLimiter,
    asyncHandler,
    errorHandler
};
