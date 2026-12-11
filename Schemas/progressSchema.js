const mongoose = require('mongoose');

const waterLogSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    amountMl: {
        type: Number,
        required: [true, "Water amount (ml) is required"],
        min: [10, "Minimum water log is 10 ml"],
        max: [5000, "Maximum single water log is 5000 ml"]
    },
    dateKey: {
        type: String,
        required: true,
        index: true,
        default: () => new Date().toISOString().slice(0, 10)
    }
}, { timestamps: true });

const weightLogSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true,
        index: true
    },
    weightKg: {
        type: Number,
        required: [true, "Weight (kg) is required"],
        min: [20, "Weight must be at least 20 kg"],
        max: [400, "Weight must be under 400 kg"]
    },
    dateKey: {
        type: String,
        required: true,
        default: () => new Date().toISOString().slice(0, 10)
    },
    note: {
        type: String,
        trim: true,
        maxlength: 200
    }
}, { timestamps: true });

const waterModel = mongoose.model("waterlogs", waterLogSchema);
const weightModel = mongoose.model("weightlogs", weightLogSchema);

module.exports = { waterModel, weightModel };
