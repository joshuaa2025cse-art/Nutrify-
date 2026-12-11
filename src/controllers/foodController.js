const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const foodModel = require("../../Schemas/foodSchema");

async function addFood(req, res) {
    if (Array.isArray(req.body)) {
        if (req.body.length === 0) {
            return res.status(400).json({ message: "Food list cannot be empty" });
        }
        const data = await foodModel.insertMany(req.body, { ordered: true });
        return res.status(201).json({
            message: "Foods added successfully",
            count: data.length,
            data
        });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
        return res.status(400).json({ message: "Food data is required" });
    }

    const data = await foodModel.create(req.body);
    return res.status(201).json({
        message: "Food added successfully",
        data
    });
}

function buildFoodFilter(query) {
    const filter = {};
    const searchTerm = query.search || query.q;
    if (searchTerm) {
        filter.name = { $regex: String(searchTerm).trim(), $options: "i" };
    }
    if (query.category && query.category !== "All") {
        filter.category = query.category;
    }
    if (query.foodType && query.foodType !== "All") {
        filter.foodType = query.foodType;
    }
    if (query.minCalories || query.maxCalories) {
        filter.calories = {};
        if (query.minCalories) filter.calories.$gte = Number(query.minCalories);
        if (query.maxCalories) filter.calories.$lte = Number(query.maxCalories);
    }
    return filter;
}

async function listFoods(req, res) {
    const filter = buildFoodFilter(req.query);
    const hasPagination = req.query.page || req.query.limit || req.baseUrl === "/api/foods";

    const sortMap = {
        calories_asc: { calories: 1 },
        calories_desc: { calories: -1 },
        protein_desc: { protein: -1 },
        name_asc: { name: 1 },
        newest: { createdAt: -1 }
    };
    const sort = sortMap[req.query.sort] || { name: 1 };

    if (!hasPagination) {
        const items = await foodModel.find(filter).sort(sort);
        return res.status(200).json(items);
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
        foodModel.find(filter).sort(sort).skip(skip).limit(limit),
        foodModel.countDocuments(filter)
    ]);

    return res.status(200).json({
        items,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
    });
}

async function getFoodByNameOrId(req, res) {
    const param = req.params.idOrName || req.params.name;
    if (mongoose.Types.ObjectId.isValid(param)) {
        const doc = await foodModel.findById(param);
        if (!doc) {
            return res.status(404).json({ message: "Food item not found" });
        }
        return res.status(200).json(doc);
    }

    const data = await foodModel.find({
        name: { $regex: String(param).trim(), $options: "i" }
    });
    if (!data.length) {
        return res.status(404).json({ message: "no food items were found" });
    }
    return res.status(200).json(data);
}

async function updateFood(req, res) {
    const updated = await foodModel.findByIdAndUpdate(
        req.params.id,
        { $set: req.body },
        { new: true, runValidators: true }
    );
    if (!updated) {
        return res.status(404).json({ message: "Food item not found" });
    }
    return res.status(200).json({ message: "Food updated successfully", data: updated });
}

async function deleteFood(req, res) {
    const deleted = await foodModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
        return res.status(404).json({ message: "Food item not found" });
    }
    return res.status(200).json({ message: "Food deleted successfully" });
}

async function seedDefaultFoods(_req, res) {
    const foodsPath = path.join(__dirname, "../../foods.json");
    if (!fs.existsSync(foodsPath)) {
        return res.status(404).json({ message: "foods.json not found" });
    }

    const raw = JSON.parse(fs.readFileSync(foodsPath, "utf8"));
    const existingFoods = await foodModel.find({}, { name: 1, image: 1 });
    const existingByName = new Map(existingFoods.map((f) => [f.name.toLowerCase(), f]));

    const toInsert = [];
    let updatedImages = 0;
    for (const item of raw) {
        if (!item.name) continue;
        const found = existingByName.get(item.name.toLowerCase());
        if (!found) {
            toInsert.push(item);
        } else if (item.image && (!found.image || found.image.includes("example.com"))) {
            await foodModel.updateOne({ _id: found._id }, { $set: { image: item.image } });
            updatedImages += 1;
        }
    }

    let inserted = [];
    if (toInsert.length > 0) {
        inserted = await foodModel.insertMany(toInsert, { ordered: true });
    }

    return res.status(200).json({
        message: "Seed completed",
        insertedCount: inserted.length,
        updatedImages,
        totalFoods: existingFoods.length + inserted.length
    });
}

module.exports = {
    addFood,
    listFoods,
    getFoodByNameOrId,
    updateFood,
    deleteFood,
    seedDefaultFoods
};
