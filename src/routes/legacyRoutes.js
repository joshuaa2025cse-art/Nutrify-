const express = require("express");
const authController = require("../controllers/authController");
const foodController = require("../controllers/foodController");
const trackController = require("../controllers/trackController");
const userModel = require("../../Schemas/userSchema");
const {
    authenticate,
    requireAdmin,
    requireSelfOrAdmin,
    authLimiter,
    asyncHandler
} = require("../middleware/auth");

const router = express.Router();

router.post("/register", authLimiter, asyncHandler(authController.register));
router.post("/login", authLimiter, asyncHandler(authController.login));

router.post("/addfood", authenticate, requireAdmin, asyncHandler(foodController.addFood));
router.post("/foods", authenticate, requireAdmin, asyncHandler(foodController.addFood));
router.get("/foods", authenticate, asyncHandler(foodController.listFoods));
router.get("/foods/:name", authenticate, asyncHandler(foodController.getFoodByNameOrId));

router.post("/addfoodtracks", authenticate, asyncHandler(trackController.createTrack));
router.get("/mytrack/:id", authenticate, requireSelfOrAdmin("id"), asyncHandler(trackController.listMyTracks));
router.get("/mytrack/:id/:date", authenticate, requireSelfOrAdmin("id"), asyncHandler(trackController.listMyTracks));

router.get("/users", authenticate, requireAdmin, asyncHandler(async (_req, res) => {
    const users = await userModel.find().sort({ createdAt: -1 });
    return res.status(200).json(users);
}));

module.exports = router;
