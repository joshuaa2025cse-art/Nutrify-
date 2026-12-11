const foodModel = require("../../Schemas/foodSchema");
const trackModel = require("../../Schemas/trackSchema");
const { normalizeDate, scaleFoodNutrition, sumNutrition } = require("../utils/nutrition");

async function createTrack(req, res) {
    const body = req.body || {};
    const targetUserId = req.user.role === "admin" && body.userId ? body.userId : req.user.id;
    const { foodId, quantity, mealType, date, notes } = body;

    if (!foodId) {
        return res.status(400).json({ message: "foodId is required" });
    }

    const food = await foodModel.findById(foodId);
    if (!food) {
        return res.status(404).json({ message: "Food item not found" });
    }

    const qty = Number(quantity ?? food.servingSize ?? 100);
    if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ message: "Quantity must be a positive number" });
    }

    const { dateKey, legacyDate } = normalizeDate(date);
    const nutrition = scaleFoodNutrition(food, qty);

    const created = await trackModel.create({
        userId: targetUserId,
        foodId: food._id,
        quantity: qty,
        mealType: mealType || "Snack",
        date: legacyDate,
        dateKey,
        notes,
        nutrition
    });

    const populated = await trackModel.findById(created._id).populate("foodId");
    return res.status(201).json({
        message: "Foods are tracked",
        data: populated
    });
}

async function listMyTracks(req, res) {
    const targetUserId = req.params.id || req.user.id;
    const query = { userId: targetUserId };

    const requestedDate = req.params.date || req.query.date;
    if (requestedDate) {
        const { dateKey, legacyDate } = normalizeDate(requestedDate);
        query.$or = [{ dateKey }, { date: legacyDate }];
    } else if (req.query.startDate && req.query.endDate) {
        const start = normalizeDate(req.query.startDate).dateKey;
        const end = normalizeDate(req.query.endDate).dateKey;
        query.dateKey = { $gte: start, $lte: end };
    }

    if (req.query.mealType && req.query.mealType !== "All") {
        query.mealType = req.query.mealType;
    }

    const tracks = await trackModel
        .find(query)
        .populate("foodId")
        .sort({ dateKey: -1, createdAt: -1 });

    if (req.baseUrl === "/api/tracks") {
        return res.status(200).json({
            items: tracks,
            count: tracks.length,
            totals: sumNutrition(tracks)
        });
    }

    return res.status(200).json(tracks);
}

async function updateTrack(req, res) {
    const track = await trackModel.findById(req.params.id);
    if (!track) {
        return res.status(404).json({ message: "Track entry not found" });
    }

    if (req.user.role !== "admin" && String(track.userId) !== String(req.user.id)) {
        return res.status(403).json({ message: "Forbidden" });
    }

    const food = await foodModel.findById(track.foodId);
    if (req.body.quantity !== undefined) {
        const qty = Number(req.body.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
            return res.status(400).json({ message: "Quantity must be positive" });
        }
        track.quantity = qty;
        if (food) {
            track.nutrition = scaleFoodNutrition(food, qty);
        }
    }

    if (req.body.mealType) {
        track.mealType = req.body.mealType;
    }
    if (req.body.notes !== undefined) {
        track.notes = req.body.notes;
    }
    if (req.body.date) {
        const { dateKey, legacyDate } = normalizeDate(req.body.date);
        track.dateKey = dateKey;
        track.date = legacyDate;
    }

    await track.save();
    const populated = await trackModel.findById(track._id).populate("foodId");
    return res.status(200).json({ message: "Track updated", data: populated });
}

async function deleteTrack(req, res) {
    const track = await trackModel.findById(req.params.id);
    if (!track) {
        return res.status(404).json({ message: "Track entry not found" });
    }
    if (req.user.role !== "admin" && String(track.userId) !== String(req.user.id)) {
        return res.status(403).json({ message: "Forbidden" });
    }
    await track.deleteOne();
    return res.status(200).json({ message: "Track deleted" });
}

async function copyDayTracks(req, res) {
    const target = normalizeDate(req.body?.targetDate);
    let sourceInput = req.body?.sourceDate;
    if (!sourceInput) {
        const [y, m, d] = target.dateKey.split("-").map(Number);
        const prev = new Date(Date.UTC(y, m - 1, d));
        prev.setUTCDate(prev.getUTCDate() - 1);
        sourceInput = prev.toISOString().slice(0, 10);
    }
    const source = normalizeDate(sourceInput);

    const sourceTracks = await trackModel
        .find({
            userId: req.user.id,
            $or: [{ dateKey: source.dateKey }, { date: source.legacyDate }]
        })
        .populate("foodId");

    if (!sourceTracks.length) {
        return res.status(404).json({ message: `No meals found on ${source.dateKey} to copy` });
    }

    const docs = sourceTracks.map((item) => ({
        userId: req.user.id,
        foodId: item.foodId?._id || item.foodId,
        quantity: item.quantity,
        mealType: item.mealType || "Snack",
        date: target.legacyDate,
        dateKey: target.dateKey,
        notes: item.notes,
        nutrition: item.foodId ? scaleFoodNutrition(item.foodId, item.quantity) : item.nutrition
    }));

    const inserted = await trackModel.insertMany(docs);
    return res.status(201).json({
        message: `Copied ${inserted.length} meal(s) from ${source.dateKey}`,
        copiedCount: inserted.length,
        targetDate: target.dateKey
    });
}

module.exports = {
    createTrack,
    listMyTracks,
    updateTrack,
    deleteTrack,
    copyDayTracks
};
