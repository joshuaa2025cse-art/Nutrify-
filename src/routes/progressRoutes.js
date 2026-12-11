const express = require("express");
const progressController = require("../controllers/progressController");
const { authenticate, asyncHandler } = require("../middleware/auth");
const { validateBody } = require("../middleware/validate");

const router = express.Router();

router.post(
    "/water",
    authenticate,
    validateBody({ amountMl: { required: true, type: "number", min: 10, max: 5000 } }),
    asyncHandler(progressController.logWater)
);
router.get("/water", authenticate, asyncHandler(progressController.getWaterLogs));
router.delete("/water/:id", authenticate, asyncHandler(progressController.deleteWaterLog));

router.post(
    "/weight",
    authenticate,
    validateBody({ weightKg: { required: true, type: "number", min: 20, max: 400 } }),
    asyncHandler(progressController.logWeight)
);
router.get("/weight", authenticate, asyncHandler(progressController.getWeightLogs));
router.delete("/weight/:id", authenticate, asyncHandler(progressController.deleteWeightLog));

module.exports = router;
