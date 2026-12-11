const express = require("express");
const trackController = require("../controllers/trackController");
const { authenticate, asyncHandler } = require("../middleware/auth");
const { validateBody } = require("../middleware/validate");

const router = express.Router();

router.post(
    "/",
    authenticate,
    validateBody({
        foodId: { required: true, type: "string" },
        quantity: { type: "number", min: 1, max: 5000 },
        mealType: { enum: ["Breakfast", "Lunch", "Dinner", "Snack"] }
    }),
    asyncHandler(trackController.createTrack)
);
router.post("/copy-day", authenticate, asyncHandler(trackController.copyDayTracks));
router.get("/", authenticate, asyncHandler(trackController.listMyTracks));
router.patch("/:id", authenticate, asyncHandler(trackController.updateTrack));
router.delete("/:id", authenticate, asyncHandler(trackController.deleteTrack));

module.exports = router;
