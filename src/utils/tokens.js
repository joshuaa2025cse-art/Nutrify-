const crypto = require("crypto");
const jwt = require("jsonwebtoken");

function getJwtSecret() {
    return process.env.secret_Key || process.env.JWT_SECRET || "nutrify-super-secret-key";
}

function getRefreshSecret() {
    return process.env.REFRESH_SECRET || `${getJwtSecret()}-refresh`;
}

function signAccessToken(user) {
    return jwt.sign(
        {
            id: String(user._id),
            role: user.role,
            email: user.email,
            username: user.username || null
        },
        getJwtSecret(),
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );
}

function signRefreshToken(user) {
    return jwt.sign(
        {
            id: String(user._id),
            type: "refresh"
        },
        getRefreshSecret(),
        { expiresIn: process.env.REFRESH_EXPIRES_IN || "30d" }
    );
}

function verifyAccessToken(token) {
    return jwt.verify(token, getJwtSecret());
}

function verifyRefreshToken(token) {
    return jwt.verify(token, getRefreshSecret());
}

function hashValue(value) {
    return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function generateResetToken() {
    const rawToken = crypto.randomBytes(24).toString("hex");
    return {
        rawToken,
        tokenHash: hashValue(rawToken)
    };
}

module.exports = {
    signAccessToken,
    signRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    hashValue,
    generateResetToken
};
