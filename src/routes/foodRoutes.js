const express = require("express");
const foodController = require("../controllers/foodController");
const { authenticate, requireAdmin, asyncHandler } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, asyncHandler(foodController.listFoods));
router.get("/:idOrName", authenticate, asyncHandler(foodController.getFoodByNameOrId));
router.post("/", authenticate, requireAdmin, asyncHandler(foodController.addFood));
router.post("/seed", authenticate, requireAdmin, asyncHandler(foodController.seedDefaultFoods));
router.patch("/:id", authenticate, requireAdmin, asyncHandler(foodController.updateFood));
router.delete("/:id", authenticate, requireAdmin, asyncHandler(foodController.deleteFood));

module.exports = router;
