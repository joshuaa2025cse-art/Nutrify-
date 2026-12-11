const foodModel = require("../../Schemas/foodSchema");
const trackModel = require("../../Schemas/trackSchema");
const userModel = require("../../Schemas/userSchema");
const { waterModel, weightModel } = require("../../Schemas/progressSchema");
const {
    normalizeDate,
    getWeekDates,
    round2,
    calculateBMI,
    calculateDailyCalorieGoal,
    sumNutrition,
    scaleFoodNutrition
} = require("../utils/nutrition");

async function getDailySummary(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const { dateKey, legacyDate } = normalizeDate(req.query.date);
    const [tracks, waterLogs] = await Promise.all([
        trackModel
            .find({
                userId: req.user.id,
                $or: [{ dateKey }, { date: legacyDate }]
            })
            .populate("foodId"),
        waterModel.find({ userId: req.user.id, dateKey })
    ]);

    const totals = sumNutrition(tracks);
    const calorieGoal = calculateDailyCalorieGoal(user);
    const remainingCalories = round2(Math.max(0, calorieGoal - totals.calories));
    const progressPercent = calorieGoal > 0 ? Math.min(100, round2((totals.calories / calorieGoal) * 100)) : 0;

    const mealBreakdown = { Breakfast: 0, Lunch: 0, Dinner: 0, Snack: 0 };
    for (const item of tracks) {
        const cals = item.nutrition?.calories > 0
            ? item.nutrition.calories
            : item.foodId
                ? scaleFoodNutrition(item.foodId, item.quantity).calories
                : 0;
        const meal = mealBreakdown[item.mealType] !== undefined ? item.mealType : "Snack";
        mealBreakdown[meal] = round2(mealBreakdown[meal] + cals);
    }

    const waterIntakeMl = waterLogs.reduce((acc, w) => acc + (w.amountMl || 0), 0);
    const { bmi, category: bmiCategory } = calculateBMI(user.weight, user.height);

    return res.status(200).json({
        dateKey,
        calorieGoal,
        remainingCalories,
        progressPercent,
        totals,
        mealBreakdown,
        water: {
            intakeMl: waterIntakeMl,
            goalMl: user.dailyWaterGoalMl || 2500
        },
        bmi,
        bmiCategory,
        entriesCount: tracks.length
    });
}

async function getWeeklyChart(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const weekDays = getWeekDates(req.query.date);
    const dateKeys = weekDays.map((d) => d.dateKey);
    const legacyDates = weekDays.map((d) => d.legacyDate);

    const tracks = await trackModel
        .find({
            userId: req.user.id,
            $or: [{ dateKey: { $in: dateKeys } }, { date: { $in: legacyDates } }]
        })
        .populate("foodId");

    const grouped = new Map();
    for (const day of weekDays) {
        grouped.set(day.dateKey, []);
    }

    for (const track of tracks) {
        const resolvedKey = track.dateKey || normalizeDate(track.date).dateKey;
        if (grouped.has(resolvedKey)) {
            grouped.get(resolvedKey).push(track);
        }
    }

    const days = weekDays.map((day) => {
        const dayTracks = grouped.get(day.dateKey) || [];
        const totals = sumNutrition(dayTracks);
        return {
            dateKey: day.dateKey,
            dayLabel: day.dayLabel,
            entriesCount: dayTracks.length,
            ...totals
        };
    });

    const weeklyTotalCalories = round2(days.reduce((sum, d) => sum + d.calories, 0));
    const activeDays = days.filter((d) => d.calories > 0).length || 1;
    const dailyAverageCalories = round2(weeklyTotalCalories / activeDays);

    return res.status(200).json({
        targetCalories: calculateDailyCalorieGoal(user),
        weeklyTotalCalories,
        dailyAverageCalories,
        days
    });
}

async function getCategoryBreakdown(req, res) {
    const range = req.query.range || "7d";
    const { dateKey } = normalizeDate(req.query.date);
    const [year, month, day] = dateKey.split("-").map(Number);
    const end = new Date(Date.UTC(year, month - 1, day));
    const daysBack = range === "1d" ? 0 : range === "30d" ? 29 : 6;
    const start = new Date(end);
    start.setUTCDate(end.getUTCDate() - daysBack);
    const startKey = start.toISOString().slice(0, 10);

    const tracks = await trackModel
        .find({
            userId: req.user.id,
            dateKey: { $gte: startKey, $lte: dateKey }
        })
        .populate("foodId");

    const byCategory = new Map();
    for (const track of tracks) {
        const category = track.foodId?.category || "Other";
        const nutrition = track.nutrition?.calories > 0
            ? track.nutrition
            : track.foodId
                ? scaleFoodNutrition(track.foodId, track.quantity)
                : { calories: 0, protein: 0, carbs: 0, fats: 0 };

        if (!byCategory.has(category)) {
            byCategory.set(category, {
                category,
                calories: 0,
                protein: 0,
                carbs: 0,
                fats: 0,
                count: 0
            });
        }
        const entry = byCategory.get(category);
        entry.calories = round2(entry.calories + (nutrition.calories || 0));
        entry.protein = round2(entry.protein + (nutrition.protein || 0));
        entry.carbs = round2(entry.carbs + (nutrition.carbs || 0));
        entry.fats = round2(entry.fats + (nutrition.fats || 0));
        entry.count += 1;
    }

    const categories = Array.from(byCategory.values()).sort((a, b) => b.calories - a.calories);
    return res.status(200).json({
        range,
        startDate: startKey,
        endDate: dateKey,
        categories
    });
}

function computeStreakDays(dateKeysSet, targetDateKey) {
    const [y, m, d] = targetDateKey.split("-").map(Number);
    const cursor = new Date(Date.UTC(y, m - 1, d));
    if (!dateKeysSet.has(targetDateKey)) {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    let streak = 0;
    while (dateKeysSet.has(cursor.toISOString().slice(0, 10))) {
        streak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return streak;
}

async function getDailyReport(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const { dateKey, legacyDate } = normalizeDate(req.query.date);
    const [tracks, waterLogs, distinctDates] = await Promise.all([
        trackModel
            .find({
                userId: req.user.id,
                $or: [{ dateKey }, { date: legacyDate }]
            })
            .populate("foodId"),
        waterModel.find({ userId: req.user.id, dateKey }),
        trackModel.distinct("dateKey", { userId: req.user.id })
    ]);

    const totals = sumNutrition(tracks);
    const calorieGoal = calculateDailyCalorieGoal(user);
    const calorieDelta = round2(totals.calories - calorieGoal);

    const micronutrients = {
        vitaminC: 0,
        calcium: 0,
        iron: 0,
        potassium: 0,
        saturatedFat: 0,
        cholesterol: 0
    };

    for (const track of tracks) {
        const food = track.foodId;
        if (!food) continue;
        const servingSize = Number(food.servingSize) > 0 ? Number(food.servingSize) : 100;
        const ratio = (Number(track.quantity) || servingSize) / servingSize;
        for (const key of Object.keys(micronutrients)) {
            micronutrients[key] = round2(micronutrients[key] + (Number(food[key]) || 0) * ratio);
        }
    }

    const proteinTargetGrams = Math.max(50, Math.round((Number(user.weight) || 70) * 1.4));
    const proteinProgressPercent = Math.min(100, round2((totals.protein / proteinTargetGrams) * 100));

    const waterGoalMl = user.dailyWaterGoalMl || 2500;
    const waterIntakeMl = waterLogs.reduce((acc, w) => acc + (w.amountMl || 0), 0);
    const hydrationPercent = Math.min(100, round2((waterIntakeMl / waterGoalMl) * 100));

    // Calorie adherence score (40 pts), Protein (25 pts), Hydration (20 pts), Fiber/Meal variety (15 pts)
    const calDiffRatio = calorieGoal > 0 ? Math.abs(calorieDelta) / calorieGoal : 1;
    const calorieScore = tracks.length === 0 ? 0 : Math.max(0, 40 * (1 - Math.min(1, calDiffRatio * 1.25)));
    const proteinScore = 25 * (proteinProgressPercent / 100);
    const hydrationScore = 20 * (hydrationPercent / 100);
    const fiberScore = Math.min(10, (totals.fiber / 25) * 10);
    const varietyScore = Math.min(5, new Set(tracks.map((t) => t.mealType)).size * 1.5);
    const score = Math.round(calorieScore + proteinScore + hydrationScore + fiberScore + varietyScore);

    let grade = "Needs Focus";
    if (score >= 90) grade = "A+";
    else if (score >= 80) grade = "A";
    else if (score >= 70) grade = "B+";
    else if (score >= 55) grade = "B";
    else if (score >= 40) grade = "C";

    let verdict = "No meals logged yet";
    if (tracks.length > 0) {
        if (Math.abs(calorieDelta) <= calorieGoal * 0.1) verdict = "On Target — Optimal Energy Balance";
        else if (calorieDelta < 0 && calorieDelta >= -450) verdict = "Light Calorie Deficit — Clean Cut";
        else if (calorieDelta < -450) verdict = "Under-Fueled — Add Nutrient-Dense Meals";
        else verdict = "Calorie Surplus — Active Recovery Zone";
    }

    const insights = [];
    if (tracks.length === 0) {
        insights.push("Log your first meal of the day to unlock your live daily nutrition grade.");
    } else {
        if (proteinProgressPercent >= 85) {
            insights.push(`Strong protein intake (${totals.protein}g / ${proteinTargetGrams}g target).`);
        } else {
            insights.push(`Add ~${round2(proteinTargetGrams - totals.protein)}g more protein to hit your daily target.`);
        }
        if (totals.fiber < 18) {
            insights.push("Boost dietary fiber with oats, vegetables, or fresh berries.");
        } else {
            insights.push(`Great fiber density today (${totals.fiber}g logged).`);
        }
    }

    if (hydrationPercent >= 80) {
        insights.push(`Hydration is on track (${waterIntakeMl} / ${waterGoalMl} ml).`);
    } else {
        insights.push(`Drink ${Math.max(0, waterGoalMl - waterIntakeMl)} ml more water to complete your hydration goal.`);
    }

    const streakDays = computeStreakDays(new Set(distinctDates), dateKey);

    return res.status(200).json({
        dateKey,
        score,
        grade,
        verdict,
        streakDays,
        calorieGoal,
        consumedCalories: totals.calories,
        calorieDelta,
        proteinTargetGrams,
        proteinProgressPercent,
        waterIntakeMl,
        waterGoalMl,
        hydrationPercent,
        totals,
        micronutrients,
        entriesCount: tracks.length,
        insights
    });
}

async function getMacroRecommendations(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const { dateKey, legacyDate } = normalizeDate(req.query.date);
    const foodFilter = {};
    if (req.query.foodType && ["Vegetarian", "Non-Vegetarian"].includes(req.query.foodType)) {
        foodFilter.foodType = req.query.foodType;
    }

    const [tracks, foods] = await Promise.all([
        trackModel.find({ userId: req.user.id, $or: [{ dateKey }, { date: legacyDate }] }).populate("foodId"),
        foodModel.find(foodFilter).limit(60)
    ]);

    const totals = sumNutrition(tracks);
    const calorieGoal = calculateDailyCalorieGoal(user);
    const remainingCalories = round2(Math.max(0, calorieGoal - totals.calories));
    const proteinTargetGrams = Math.max(50, Math.round((Number(user.weight) || 70) * 1.4));
    const proteinGapGrams = round2(Math.max(0, proteinTargetGrams - totals.protein));

    const scored = foods
        .filter((f) => f.calories > 0)
        .map((food) => {
            const baseServing = Number(food.servingSize) || 100;
            const targetKcal = remainingCalories > 120 ? Math.min(remainingCalories * 0.55, 420) : 220;
            const rawGrams = Math.round((targetKcal / food.calories) * baseServing);
            const suggestedGrams = Math.max(40, Math.min(300, Math.round(rawGrams / 10) * 10));
            const scaled = scaleFoodNutrition(food, suggestedGrams);

            const proteinDensity = scaled.calories > 0 ? (scaled.protein / scaled.calories) * 100 : 0;
            const calorieFit = remainingCalories > 0
                ? Math.max(0, 100 - Math.abs(scaled.calories - Math.min(remainingCalories, 350)) / 4)
                : 50;
            const score = (proteinGapGrams > 15 ? proteinDensity * 6 : proteinDensity * 2) + calorieFit;

            let reason = `Adds ${scaled.calories} kcal`;
            if (proteinGapGrams > 10 && scaled.protein >= 12) {
                reason = `High-protein boost (+${scaled.protein}g protein, ${scaled.calories} kcal)`;
            } else if (scaled.fiber >= 4) {
                reason = `Fiber-rich fit (+${scaled.fiber}g fiber, ${scaled.calories} kcal)`;
            }

            return {
                food,
                suggestedGrams,
                projectedCalories: scaled.calories,
                projectedProtein: scaled.protein,
                projectedCarbs: scaled.carbs,
                projectedFats: scaled.fats,
                reason,
                score
            };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(({ score: _score, ...rest }) => rest);

    return res.status(200).json({
        dateKey,
        remainingCalories,
        proteinGapGrams,
        recommendations: scored
    });
}

async function getConsistencyAndBadges(req, res) {
    const user = await userModel.findById(req.user.id);
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const { dateKey } = normalizeDate(req.query.date);
    const [year, month, day] = dateKey.split("-").map(Number);
    const endUtc = new Date(Date.UTC(year, month - 1, day));
    const startUtc = new Date(endUtc);
    startUtc.setUTCDate(endUtc.getUTCDate() - 89);
    const startKey = startUtc.toISOString().slice(0, 10);

    const [tracks, waterLogs, weightCount] = await Promise.all([
        trackModel.find({ userId: req.user.id, dateKey: { $gte: startKey, $lte: dateKey } }),
        waterModel.find({ userId: req.user.id, dateKey: { $gte: startKey, $lte: dateKey } }),
        weightModel.countDocuments({ userId: req.user.id })
    ]);

    const calorieGoal = calculateDailyCalorieGoal(user);
    const waterGoalMl = user.dailyWaterGoalMl || 2500;
    const proteinTarget = Math.max(50, Math.round((Number(user.weight) || 70) * 1.4));

    const dailyMap = new Map();
    for (const t of tracks) {
        const key = t.dateKey;
        if (!dailyMap.has(key)) {
            dailyMap.set(key, { calories: 0, protein: 0, entriesCount: 0 });
        }
        const cur = dailyMap.get(key);
        cur.calories = round2(cur.calories + (t.nutrition?.calories || 0));
        cur.protein = round2(cur.protein + (t.nutrition?.protein || 0));
        cur.entriesCount += 1;
    }

    const waterByDay = new Map();
    for (const w of waterLogs) {
        waterByDay.set(w.dateKey, (waterByDay.get(w.dateKey) || 0) + (w.amountMl || 0));
    }

    const heatmap = [];
    for (let i = 0; i < 90; i += 1) {
        const d = new Date(startUtc);
        d.setUTCDate(startUtc.getUTCDate() + i);
        const k = d.toISOString().slice(0, 10);
        const stats = dailyMap.get(k) || { calories: 0, protein: 0, entriesCount: 0 };
        let level = 0;
        if (stats.entriesCount > 0) {
            const diffRatio = calorieGoal > 0 ? Math.abs(stats.calories - calorieGoal) / calorieGoal : 1;
            if (diffRatio <= 0.15) level = 3;
            else if (stats.calories >= calorieGoal * 0.5) level = 2;
            else level = 1;
        }
        heatmap.push({ dateKey: k, calories: stats.calories, entriesCount: stats.entriesCount, level });
    }

    const trackedDatesSet = new Set(dailyMap.keys());
    const streakDays = computeStreakDays(trackedDatesSet, dateKey);
    const hydrationGoalDays = Array.from(waterByDay.values()).filter((ml) => ml >= waterGoalMl).length;
    const proteinHitDays = Array.from(dailyMap.values()).filter((d) => d.protein >= proteinTarget).length;
    const precisionDays = heatmap.filter((h) => h.level === 3).length;

    const badges = [
        { id: "first_meal", title: "First Bite", desc: "Log your first meal", unlocked: tracks.length >= 1, progress: `${Math.min(tracks.length, 1)}/1` },
        { id: "streak_3", title: "3-Day Momentum", desc: "Track meals 3 days in a row", unlocked: streakDays >= 3, progress: `${Math.min(streakDays, 3)}/3` },
        { id: "streak_7", title: "7-Day Iron Habit", desc: "Track meals 7 days in a row", unlocked: streakDays >= 7, progress: `${Math.min(streakDays, 7)}/7` },
        { id: "hydration_hero", title: "Hydration Hero", desc: "Hit your daily water target", unlocked: hydrationGoalDays >= 1, progress: `${Math.min(hydrationGoalDays, 1)}/1` },
        { id: "protein_pro", title: "Protein Champion", desc: "Hit your daily protein target", unlocked: proteinHitDays >= 1, progress: `${Math.min(proteinHitDays, 1)}/1` },
        { id: "precision", title: "Calorie Precision", desc: "Finish a day within 15% of goal", unlocked: precisionDays >= 1, progress: `${Math.min(precisionDays, 1)}/1` },
        { id: "weight_tracker", title: "Scale Check-In", desc: "Log your body weight trend", unlocked: weightCount >= 1, progress: `${Math.min(weightCount, 1)}/1` }
    ];

    return res.status(200).json({
        dateKey,
        streakDays,
        activeDaysLast90: trackedDatesSet.size,
        heatmap,
        badges
    });
}

module.exports = {
    getDailySummary,
    getWeeklyChart,
    getCategoryBreakdown,
    getDailyReport,
    getMacroRecommendations,
    getConsistencyAndBadges
};
