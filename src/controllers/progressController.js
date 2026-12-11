const userModel = require("../../Schemas/userSchema");
const { waterModel, weightModel } = require("../../Schemas/progressSchema");
const { normalizeDate } = require("../utils/nutrition");

async function logWater(req, res) {
    const amountMl = Number(req.body?.amountMl);
    if (!Number.isFinite(amountMl) || amountMl < 10) {
        return res.status(400).json({ message: "Valid amountMl (>= 10) is required" });
    }
    const { dateKey } = normalizeDate(req.body?.date);
    const created = await waterModel.create({
        userId: req.user.id,
        amountMl,
        dateKey
    });
    return res.status(201).json({ message: "Water logged", data: created });
}

async function getWaterLogs(req, res) {
    const { dateKey } = normalizeDate(req.query.date);
    const logs = await waterModel.find({ userId: req.user.id, dateKey }).sort({ createdAt: -1 });
    const totalMl = logs.reduce((sum, item) => sum + (item.amountMl || 0), 0);
    return res.status(200).json({ dateKey, totalMl, logs });
}

async function deleteWaterLog(req, res) {
    const deleted = await waterModel.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
        return res.status(404).json({ message: "Water log not found" });
    }
    return res.status(200).json({ message: "Water log removed" });
}

async function logWeight(req, res) {
    const weightKg = Number(req.body?.weightKg);
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 400) {
        return res.status(400).json({ message: "Valid weightKg between 20 and 400 is required" });
    }
    const { dateKey } = normalizeDate(req.body?.date);
    const created = await weightModel.create({
        userId: req.user.id,
        weightKg,
        dateKey,
        note: req.body?.note
    });
    await userModel.updateOne({ _id: req.user.id }, { $set: { weight: weightKg } });
    return res.status(201).json({ message: "Weight logged", data: created });
}

async function getWeightLogs(req, res) {
    const logs = await weightModel.find({ userId: req.user.id }).sort({ dateKey: 1, createdAt: 1 }).limit(90);
    return res.status(200).json({ logs });
}

async function deleteWeightLog(req, res) {
    const deleted = await weightModel.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
        return res.status(404).json({ message: "Weight log not found" });
    }
    return res.status(200).json({ message: "Weight log removed" });
}

module.exports = {
    logWater,
    getWaterLogs,
    deleteWaterLog,
    logWeight,
    getWeightLogs,
    deleteWeightLog
};
