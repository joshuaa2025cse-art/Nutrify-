const express = require("express");
const authController = require("../controllers/authController");
const { authenticate, authLimiter, asyncHandler } = require("../middleware/auth");

const router = express.Router();

router.post("/register", authLimiter, asyncHandler(authController.register));
router.post("/login", authLimiter, asyncHandler(authController.login));
router.post("/refresh", asyncHandler(authController.refreshSession));
router.post("/logout", authenticate, asyncHandler(authController.logout));
router.post("/forgot-password", authLimiter, asyncHandler(authController.forgotPassword));
router.post("/reset-password", authLimiter, asyncHandler(authController.resetPassword));
router.get("/me", authenticate, asyncHandler(authController.getMe));
router.patch("/me", authenticate, asyncHandler(authController.updateMe));
router.post("/avatar", authenticate, asyncHandler(authController.uploadAvatar));
router.post("/change-password", authenticate, asyncHandler(authController.changePassword));

module.exports = router;
