const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is Required"],
        trim: true,
        minlength: [3, "Atleast 3 char needed in name"]
    },
    username: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
        lowercase: true,
        minlength: [3, "Username must be at least 3 characters"]
    },
    age: {
        type: Number,
        required: [true, "Age is required"],
        min: [16, "Age should be atleast 16"]
    },
    email: {
        type: String,
        unique: [true, "Email already registerd"],
        required: [true, "please pass email id"],
        trim: true,
        lowercase: true
    },
    password: {
        type: String,
        required: [true, "Password is required"],
        minlength: [8, "Min 8 char are required"]
    },
    height: {
        type: Number,
        required: [true, "Height Field is mandatory"]
    },
    weight: {
        type: Number,
        required: [true, "Weight Field is Mandatory"]
    },
    gender: {
        type: String,
        enum: ["male", "female", "other"],
        default: "other"
    },
    activityLevel: {
        type: String,
        enum: ["sedentary", "light", "moderate", "active", "very_active"],
        default: "moderate"
    },
    goal: {
        type: String,
        enum: ["lose", "maintain", "gain"],
        default: "maintain"
    },
    dailyCalorieGoal: {
        type: Number,
        min: [800, "Daily calorie goal must be at least 800"]
    },
    dailyWaterGoalMl: {
        type: Number,
        default: 2500
    },
    language: {
        type: String,
        default: "en"
    },
    avatar: {
        type: String,
        default: ""
    },
    role: {
        type: String,
        enum: ["student", "admin", "user"],
        default: "student"
    },
    isActive: {
        type: Boolean,
        default: true
    },
    resetPasswordTokenHash: {
        type: String
    },
    resetPasswordExpires: {
        type: Date
    },
    refreshTokens: {
        type: [String],
        default: []
    }
}, { timestamps: true });

userSchema.set("toJSON", {
    transform: (_doc, ret) => {
        delete ret.password;
        delete ret.resetPasswordTokenHash;
        delete ret.resetPasswordExpires;
        delete ret.refreshTokens;
        delete ret.__v;
        return ret;
    }
});

const userModel = mongoose.model("users", userSchema);

module.exports = userModel;
