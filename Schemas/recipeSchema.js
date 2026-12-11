const mongoose = require("mongoose");

const ingredientSchema = new mongoose.Schema({
    foodId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "foods",
        required: true
    },
    grams: {
        type: Number,
        required: true,
        min: [1, "Ingredient grams must be positive"]
    }
}, { _id: false });

const recipeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    name: {
        type: String,
        required: [true, "Recipe name is required"],
        trim: true,
        minlength: 2,
        maxlength: 80
    },
    mealType: {
        type: String,
        enum: ["Breakfast", "Lunch", "Dinner", "Snack"],
        default: "Lunch"
    },
    ingredients: {
        type: [ingredientSchema],
        validate: {
            validator: (arr) => Array.isArray(arr) && arr.length >= 1,
            message: "Recipe requires at least 1 ingredient"
        }
    },
    totalNutrition: {
        calories: { type: Number, default: 0 },
        protein: { type: Number, default: 0 },
        carbs: { type: Number, default: 0 },
        fats: { type: Number, default: 0 },
        fiber: { type: Number, default: 0 }
    }
}, { timestamps: true });

const recipeModel = mongoose.model("recipes", recipeSchema);
module.exports = recipeModel;
