const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name Is Required"],
        trim: true,
        minlength: [2, "Atleast 2 char needed for name"]
    },
    category: {
        type: String,
        required: [true, "Category Is Required"],
        enum: ["Fruits", "Vegetables", "Grains", "Indian Dishes", "Protein", "High Protein", "Healthy Bowls", "Breakfast", "Beverages", "Snacks", "Dairy", "Nuts"]
    },
    image: {
        type: String,
        required: [true, "Image Is Required"]
    },
    servingSize: {
        type: Number,
        required: [true, "Serving Size Is Required"],
        default: 100
    },
    servingUnit: {
        type: String,
        required: [true, "Serving Unit Is Required"],
        default: "g"
    },
    calories: {
        type: Number,
        required: [true, "Calories Is Required"]
    },
    protein: {
        type: Number,
        required: [true, "Protein Is Required"]
    },
    carbs: {
        type: Number,
        required: [true, "Carbs Is Required"]
    },
    fats: {
        type: Number,
        required: [true, "Fats Is Required"]
    },
    fiber: {
        type: Number,
        required: [true, "Fiber Is Required"]
    },
    sugar: {
        type: Number,
        required: [true, "Sugar Is Required"]
    },
    saturatedFat: {
        type: Number,
        required: [true, "Saturated Fat Is Required"]
    },
    cholesterol: {
        type: Number,
        required: [true, "Cholesterol Is Required"]
    },
    sodium: {
        type: Number,
        required: [true, "Sodium Is Required"]
    },
    potassium: {
        type: Number,
        required: [true, "Potassium Is Required"]
    },
    vitaminC: {
        type: Number,
        required: [true, "Vitamin C Is Required"]
    },
    calcium: {
        type: Number,
        required: [true, "Calcium Is Required"]
    },
    iron: {
        type: Number,
        required: [true, "Iron Is Required"]
    },
    foodType: {
        type: String,
        required: [true, "Food Type Is Required"],
        enum: ["Vegetarian", "Non-Vegetarian"]
    }
}, { timestamps: true });

foodSchema.index({ name: "text", category: 1, foodType: 1 });

const foodModel = mongoose.model("foods", foodSchema);

module.exports = foodModel;
