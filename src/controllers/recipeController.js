const recipeModel = require("../../Schemas/recipeSchema");
const foodModel = require("../../Schemas/foodSchema");
const trackModel = require("../../Schemas/trackSchema");
const { normalizeDate, round2, scaleFoodNutrition } = require("../utils/nutrition");

async function listRecipes(req, res) {
    const recipes = await recipeModel
        .find({ userId: req.user.id })
        .populate("ingredients.foodId")
        .sort({ createdAt: -1 });
    return res.status(200).json({ items: recipes, count: recipes.length });
}

async function createRecipe(req, res) {
    const { name, mealType, ingredients } = req.body || {};
    const foodIds = ingredients.map((i) => i.foodId);
    const foods = await foodModel.find({ _id: { $in: foodIds } });
    const foodMap = new Map(foods.map((f) => [String(f._id), f]));

    const totalNutrition = { calories: 0, protein: 0, carbs: 0, fats: 0, fiber: 0 };
    const cleanIngredients = [];

    for (const ing of ingredients) {
        const food = foodMap.get(String(ing.foodId));
        if (!food) {
            return res.status(404).json({ message: `Ingredient food not found: ${ing.foodId}` });
        }
        const grams = Number(ing.grams);
        if (!Number.isFinite(grams) || grams <= 0) {
            return res.status(400).json({ message: "Ingredient grams must be positive" });
        }
        const scaled = scaleFoodNutrition(food, grams);
        for (const key of Object.keys(totalNutrition)) {
            totalNutrition[key] = round2(totalNutrition[key] + (scaled[key] || 0));
        }
        cleanIngredients.push({ foodId: food._id, grams });
    }

    const created = await recipeModel.create({
        userId: req.user.id,
        name: String(name).trim(),
        mealType: mealType || "Lunch",
        ingredients: cleanIngredients,
        totalNutrition
    });

    const populated = await recipeModel.findById(created._id).populate("ingredients.foodId");
    return res.status(201).json({ message: "Recipe saved", data: populated });
}

async function deleteRecipe(req, res) {
    const deleted = await recipeModel.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
        return res.status(404).json({ message: "Recipe not found" });
    }
    return res.status(200).json({ message: "Recipe deleted" });
}

async function logRecipe(req, res) {
    const recipe = await recipeModel
        .findOne({ _id: req.params.id, userId: req.user.id })
        .populate("ingredients.foodId");
    if (!recipe) {
        return res.status(404).json({ message: "Recipe not found" });
    }

    const { dateKey, legacyDate } = normalizeDate(req.body?.date);
    const mealType = req.body?.mealType || recipe.mealType || "Lunch";

    const docs = recipe.ingredients
        .filter((ing) => ing.foodId)
        .map((ing) => ({
            userId: req.user.id,
            foodId: ing.foodId._id,
            quantity: ing.grams,
            mealType,
            date: legacyDate,
            dateKey,
            notes: `Recipe: ${recipe.name}`,
            nutrition: scaleFoodNutrition(ing.foodId, ing.grams)
        }));

    if (!docs.length) {
        return res.status(400).json({ message: "Recipe has no valid food ingredients" });
    }

    const inserted = await trackModel.insertMany(docs);
    return res.status(201).json({
        message: `Logged "${recipe.name}" (${inserted.length} ingredients)`,
        loggedCount: inserted.length
    });
}

module.exports = {
    listRecipes,
    createRecipe,
    deleteRecipe,
    logRecipe
};
