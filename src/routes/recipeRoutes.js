const express = require("express");
const recipeController = require("../controllers/recipeController");
const { authenticate, asyncHandler } = require("../middleware/auth");
const { validateBody } = require("../middleware/validate");

const router = express.Router();

router.use(authenticate);

router.get("/", asyncHandler(recipeController.listRecipes));
router.post(
    "/",
    validateBody({
        name: { required: true, type: "string", minLength: 2, maxLength: 80 },
        mealType: { enum: ["Breakfast", "Lunch", "Dinner", "Snack"] },
        ingredients: { required: true, type: "array", minItems: 1 }
    }),
    asyncHandler(recipeController.createRecipe)
);
router.delete("/:id", asyncHandler(recipeController.deleteRecipe));
router.post("/:id/log", asyncHandler(recipeController.logRecipe));

module.exports = router;
