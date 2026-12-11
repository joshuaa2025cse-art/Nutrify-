const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const userModel = require("../../Schemas/userSchema");
const {
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    generateResetToken,
    hashValue
} = require("../utils/tokens");
const { calculateBMI, calculateDailyCalorieGoal } = require("../utils/nutrition");

function buildUserResponse(userDoc) {
    const user = userDoc.toJSON ? userDoc.toJSON() : { ...userDoc };
    const { bmi, category } = calculateBMI(user.weight, user.height);
    const defaultAvatar = user.role === "admin" ? "/images/avatar-admin.jpg" : "/images/avatar-user.jpg";
    return {
        ...user,
        avatar: user.avatar || defaultAvatar,
        bmi,
        bmiCategory: category,
        calculatedCalorieGoal: calculateDailyCalorieGoal(user)
    };
}

async function register(req, res) {
    const body = req.body || {};
    const {
        name,
        username,
        age,
        email,
        password,
        height,
        weight,
        gender,
        activityLevel,
        goal,
        dailyCalorieGoal,
        dailyWaterGoalMl,
        language,
        role,
        adminKey
    } = body;

    if (!password || String(password).length < 8) {
        return res.status(400).json({ message: "Min 8 char are required" });
    }
    if (!email) {
        return res.status(400).json({ message: "please pass email id" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedUsername = username ? String(username).trim().toLowerCase() : undefined;

    const duplicateQuery = normalizedUsername
        ? { $or: [{ email: normalizedEmail }, { username: normalizedUsername }] }
        : { email: normalizedEmail };

    const existing = await userModel.findOne(duplicateQuery);
    if (existing) {
        const conflictField = existing.email === normalizedEmail ? "Email" : "Username";
        return res.status(409).json({ message: `${conflictField} already registered` });
    }

    let assignedRole = "student";
    if (role === "user" || role === "student") {
        assignedRole = role;
    } else if (role === "admin" && process.env.ADMIN_REGISTER_KEY && adminKey === process.env.ADMIN_REGISTER_KEY) {
        assignedRole = "admin";
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    const createdUser = await userModel.create({
        name,
        ...(normalizedUsername ? { username: normalizedUsername } : {}),
        age,
        email: normalizedEmail,
        password: passwordHash,
        height,
        weight,
        gender,
        activityLevel,
        goal,
        dailyCalorieGoal,
        dailyWaterGoalMl,
        language: language || "en",
        role: assignedRole
    });

    const token = signAccessToken(createdUser);
    const refreshToken = signRefreshToken(createdUser);
    createdUser.refreshTokens.push(hashValue(refreshToken));
    await createdUser.save();

    return res.status(201).json({
        message: "User Created Succesfully",
        token,
        refreshToken,
        user: buildUserResponse(createdUser)
    });
}

async function login(req, res) {
    const body = req.body || {};
    const rawIdentifier = body.identifier || body.email || body.username;
    const password = body.password;

    if (!rawIdentifier || !password) {
        return res.status(400).json({ message: "Email or Username and password are required" });
    }

    const identifier = String(rawIdentifier).trim().toLowerCase();
    const user = await userModel.findOne({
        $or: [{ email: identifier }, { username: identifier }]
    });

    if (!user) {
        return res.status(404).json({ message: "user not found" });
    }

    if (user.isActive === false) {
        return res.status(403).json({ message: "Account is deactivated. Please contact support." });
    }

    const isValid = await bcrypt.compare(String(password), user.password);
    if (!isValid) {
        return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokens = [...(user.refreshTokens || []).slice(-4), hashValue(refreshToken)];
    await user.save();

    return res.status(200).json({
        message: "token generated successfully",
        token,
        refreshToken,
        user: buildUserResponse(user)
    });
}

async function refreshSession(req, res) {
    const { refreshToken } = req.body || {};
    if (!refreshToken) {
        return res.status(400).json({ message: "Refresh token is required" });
    }

    let decoded;
    try {
        decoded = verifyRefreshToken(refreshToken);
    } catch (_err) {
        return res.status(401).json({ message: "Invalid or expired refresh token" });
    }

    const user = await userModel.findById(decoded.id);
    if (!user || user.isActive === false) {
        return res.status(401).json({ message: "User session no longer valid" });
    }

    const tokenHash = hashValue(refreshToken);
    if (!user.refreshTokens.includes(tokenHash)) {
        return res.status(401).json({ message: "Refresh token revoked" });
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    user.refreshTokens = [
        ...user.refreshTokens.filter((t) => t !== tokenHash).slice(-4),
        hashValue(newRefreshToken)
    ];
    await user.save();

    return res.status(200).json({
        token: newAccessToken,
        refreshToken: newRefreshToken,
        user: buildUserResponse(user)
    });
}

async function logout(req, res) {
    const { refreshToken } = req.body || {};
    if (req.user && refreshToken) {
        const tokenHash = hashValue(refreshToken);
        await userModel.updateOne(
            { _id: req.user.id },
            { $pull: { refreshTokens: tokenHash } }
        );
    }
    return res.status(200).json({ message: "Logged out successfully" });
}

async function forgotPassword(req, res) {
    const rawIdentifier = req.body?.identifier || req.body?.email || req.body?.username;
    if (!rawIdentifier) {
        return res.status(400).json({ message: "Email or username is required" });
    }

    const identifier = String(rawIdentifier).trim().toLowerCase();
    const user = await userModel.findOne({
        $or: [{ email: identifier }, { username: identifier }]
    });

    if (!user) {
        return res.status(200).json({
            message: "If an account exists for that email or username, a password reset token has been generated."
        });
    }

    const { rawToken, tokenHash } = generateResetToken();
    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const response = {
        message: "If an account exists for that email or username, a password reset token has been generated."
    };
    if (process.env.NODE_ENV !== "production") {
        response.resetToken = rawToken;
        response.expiresInMinutes = 15;
    }

    return res.status(200).json(response);
}

async function resetPassword(req, res) {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword) {
        return res.status(400).json({ message: "Reset token and new password are required" });
    }
    if (String(newPassword).length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const tokenHash = hashValue(token);
    const user = await userModel.findOne({
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: { $gt: new Date() }
    });

    if (!user) {
        return res.status(400).json({ message: "Reset token is invalid or expired" });
    }

    user.password = await bcrypt.hash(String(newPassword), 10);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokens = [];
    await user.save();

    return res.status(200).json({ message: "Password has been reset successfully" });
}

async function getMe(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ user: buildUserResponse(user) });
}

async function updateMe(req, res) {
    const allowedFields = [
        "name",
        "username",
        "age",
        "height",
        "weight",
        "gender",
        "activityLevel",
        "goal",
        "dailyCalorieGoal",
        "dailyWaterGoalMl",
        "language",
        "avatar"
    ];

    const updates = {};
    for (const key of allowedFields) {
        if (req.body[key] !== undefined) {
            updates[key] = req.body[key];
        }
    }

    if (updates.username) {
        updates.username = String(updates.username).trim().toLowerCase();
    }

    const updated = await userModel.findByIdAndUpdate(
        req.user.id,
        { $set: updates },
        { new: true, runValidators: true }
    );

    if (!updated) {
        return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({
        message: "Profile updated successfully",
        user: buildUserResponse(updated)
    });
}

async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current password and new password are required" });
    }
    if (String(newPassword).length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const matches = await bcrypt.compare(String(currentPassword), user.password);
    if (!matches) {
        return res.status(401).json({ message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    return res.status(200).json({ message: "Password changed successfully" });
}

async function uploadAvatar(req, res) {
    const { imageData } = req.body || {};
    if (!imageData || typeof imageData !== "string") {
        return res.status(400).json({ message: "Image data is required" });
    }

    const trimmed = imageData.trim();
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(trimmed);
    if (!match) {
        return res.status(400).json({ message: "Invalid image format. Use PNG, JPEG, or WebP." });
    }

    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 500 * 1024) {
        return res.status(400).json({ message: "Avatar image must be under 500 KB" });
    }

    const existingUser = await userModel.findById(req.user.id);
    if (!existingUser) {
        return res.status(404).json({ message: "User not found" });
    }

    // Store compact base64 data URI directly in MongoDB so avatars persist across ephemeral cloud deploys
    if (existingUser.avatar && existingUser.avatar.startsWith("/uploads/avatars/")) {
        const oldFile = path.join(__dirname, "../..", existingUser.avatar);
        if (fs.existsSync(oldFile)) {
            fs.unlinkSync(oldFile);
        }
    }

    existingUser.avatar = trimmed;
    await existingUser.save();

    return res.status(200).json({
        message: "Profile picture saved permanently",
        avatar: trimmed,
        user: buildUserResponse(existingUser)
    });
}

module.exports = {
    register,
    login,
    refreshSession,
    logout,
    forgotPassword,
    resetPassword,
    getMe,
    updateMe,
    changePassword,
    uploadAvatar,
    buildUserResponse
};
