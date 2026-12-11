const express = require("express");
const analyticsController = require("../controllers/analyticsController");
const { authenticate, asyncHandler } = require("../middleware/auth");

const router = express.Router();

router.get("/summary", authenticate, asyncHandler(analyticsController.getDailySummary));
router.get("/weekly", authenticate, asyncHandler(analyticsController.getWeeklyChart));
router.get("/categories", authenticate, asyncHandler(analyticsController.getCategoryBreakdown));
router.get("/daily-report", authenticate, asyncHandler(analyticsController.getDailyReport));
router.get("/recommendations", authenticate, asyncHandler(analyticsController.getMacroRecommendations));
router.get("/consistency", authenticate, asyncHandler(analyticsController.getConsistencyAndBadges));

module.exports = router;
