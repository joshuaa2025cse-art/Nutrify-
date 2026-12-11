const ACTIVITY_MULTIPLIERS = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9
};

const GOAL_ADJUSTMENTS = {
    lose: -400,
    maintain: 0,
    gain: 350
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Normalizes a date string (YYYY-MM-DD, D/M/YYYY, or ISO) into both YYYY-MM-DD and legacy D/M/YYYY formats.
 */
function normalizeDate(input) {
    if (!input) {
        const now = new Date();
        return formatDatePair(now);
    }

    const str = String(input).trim();
    const ymdMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str);
    if (ymdMatch) {
        const year = Number(ymdMatch[1]);
        const month = Number(ymdMatch[2]);
        const day = Number(ymdMatch[3]);
        const d = new Date(Date.UTC(year, month - 1, day));
        if (!Number.isNaN(d.getTime())) {
            return {
                dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
                legacyDate: `${day}/${month}/${year}`
            };
        }
    }

    const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]);
        const year = Number(dmyMatch[3]);
        return {
            dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
            legacyDate: `${day}/${month}/${year}`
        };
    }

    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) {
        throw new Error(`Invalid date format: ${input}`);
    }
    return formatDatePair(parsed);
}

function formatDatePair(dateObj) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const day = dateObj.getDate();
    return {
        dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        legacyDate: `${day}/${month}/${year}`
    };
}

/**
 * Returns the Monday-to-Sunday week containing referenceDate (defaults to today).
 */
function getWeekDates(referenceDate) {
    const { dateKey } = normalizeDate(referenceDate);
    const [year, month, day] = dateKey.split("-").map(Number);
    const base = new Date(Date.UTC(year, month - 1, day));
    const utcDay = base.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    const mondayOffset = utcDay === 0 ? -6 : 1 - utcDay;

    const days = [];
    for (let i = 0; i < 7; i += 1) {
        const d = new Date(base);
        d.setUTCDate(base.getUTCDate() + mondayOffset + i);
        const y = d.getUTCFullYear();
        const m = d.getUTCMonth() + 1;
        const dd = d.getUTCDate();
        days.push({
            dateKey: `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
            legacyDate: `${dd}/${m}/${y}`,
            dayLabel: DAY_LABELS[d.getUTCDay()]
        });
    }
    return days;
}

function round2(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

function calculateBMI(weightKg, heightCm) {
    if (!weightKg || !heightCm || heightCm <= 0) {
        return { bmi: 0, category: "Unknown" };
    }
    const heightM = heightCm / 100;
    const bmi = round2(weightKg / (heightM * heightM));
    let category = "Normal";
    if (bmi < 18.5) category = "Underweight";
    else if (bmi >= 25 && bmi < 30) category = "Overweight";
    else if (bmi >= 30) category = "Obese";
    return { bmi, category };
}

function calculateDailyCalorieGoal(user) {
    if (user?.dailyCalorieGoal && user.dailyCalorieGoal >= 800) {
        return Math.round(user.dailyCalorieGoal);
    }
    const weight = Number(user?.weight) || 70;
    const height = Number(user?.height) || 170;
    const age = Number(user?.age) || 25;
    const genderOffset = user?.gender === "male" ? 5 : user?.gender === "female" ? -161 : -78;
    const bmr = 10 * weight + 6.25 * height - 5 * age + genderOffset;
    const multiplier = ACTIVITY_MULTIPLIERS[user?.activityLevel] || ACTIVITY_MULTIPLIERS.moderate;
    const adjustment = GOAL_ADJUSTMENTS[user?.goal] ?? 0;
    return Math.max(1200, Math.round(bmr * multiplier + adjustment));
}

function scaleFoodNutrition(food, quantity) {
    const servingSize = Number(food?.servingSize) > 0 ? Number(food.servingSize) : 100;
    const qty = Number(quantity) > 0 ? Number(quantity) : servingSize;
    const ratio = qty / servingSize;

    return {
        calories: round2((food?.calories || 0) * ratio),
        protein: round2((food?.protein || 0) * ratio),
        carbs: round2((food?.carbs || 0) * ratio),
        fats: round2((food?.fats || 0) * ratio),
        fiber: round2((food?.fiber || 0) * ratio),
        sugar: round2((food?.sugar || 0) * ratio),
        sodium: round2((food?.sodium || 0) * ratio)
    };
}

function sumNutrition(tracks) {
    const totals = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
        fiber: 0,
        sugar: 0,
        sodium: 0
    };

    for (const track of tracks) {
        const snapshot = track.nutrition && track.nutrition.calories > 0
            ? track.nutrition
            : track.foodId
                ? scaleFoodNutrition(track.foodId, track.quantity)
                : {};

        for (const key of Object.keys(totals)) {
            totals[key] = round2(totals[key] + (Number(snapshot[key]) || 0));
        }
    }
    return totals;
}

module.exports = {
    normalizeDate,
    getWeekDates,
    round2,
    calculateBMI,
    calculateDailyCalorieGoal,
    scaleFoodNutrition,
    sumNutrition
};
