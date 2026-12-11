const mongoose = require('mongoose');

const nutritionSnapshotSchema = new mongoose.Schema({
    calories: { type: Number, default: 0 },
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fats: { type: Number, default: 0 },
    fiber: { type: Number, default: 0 },
    sugar: { type: Number, default: 0 },
    sodium: { type: Number, default: 0 }
}, { _id: false });

const trackSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: [true, "UserId is mandatory"],
        index: true
    },
    foodId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "foods",
        required: [true, "FoodId is mandatory"]
    },
    date: {
        type: String,
        default: () => {
            const now = new Date();
            return `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;
        }
    },
    dateKey: {
        type: String,
        index: true,
        default: () => new Date().toISOString().slice(0, 10)
    },
    mealType: {
        type: String,
        enum: ["Breakfast", "Lunch", "Dinner", "Snack"],
        default: "Snack"
    },
    quantity: {
        type: Number,
        required: [true, "Quantity is mandatory"],
        min: [1, "Quantity must be greater than 0"]
    },
    notes: {
        type: String,
        trim: true,
        maxlength: 300
    },
    nutrition: {
        type: nutritionSnapshotSchema,
        default: () => ({})
    }
}, { timestamps: true });

trackSchema.index({ userId: 1, dateKey: 1 });

const trackModel = mongoose.model("tracks", trackSchema);
module.exports = trackModel;
