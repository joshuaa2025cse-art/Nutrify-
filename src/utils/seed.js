require("dotenv").config();
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const { connectDB } = require("../config/db");
const foodModel = require("../../Schemas/foodSchema");
const userModel = require("../../Schemas/userSchema");

async function ensureSeedData() {
    const foodsPath = path.join(__dirname, "../../foods.json");
    let insertedCount = 0;

    if (fs.existsSync(foodsPath)) {
        const foods = JSON.parse(fs.readFileSync(foodsPath, "utf8"));
        const existingFoods = await foodModel.find({}, { name: 1, image: 1 });
        const existingByName = new Map(existingFoods.map((f) => [f.name.toLowerCase(), f]));
        const missing = [];

        for (const item of foods) {
            if (!item.name) continue;
            const found = existingByName.get(item.name.toLowerCase());
            if (!found) {
                missing.push(item);
            } else if (item.image && (!found.image || found.image.includes("example.com"))) {
                await foodModel.updateOne({ _id: found._id }, { $set: { image: item.image } });
            }
        }

        if (missing.length > 0) {
            await foodModel.insertMany(missing, { ordered: true });
            insertedCount = missing.length;
        }
    }

    const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@nutrify.app";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@12345";
    const existingAdmin = await userModel.findOne({ email: adminEmail });
    let adminCreated = false;
    if (!existingAdmin) {
        const passwordHash = await bcrypt.hash(adminPassword, 10);
        await userModel.create({
            name: "Nutrify Admin",
            username: "superadmin",
            age: 26,
            email: adminEmail,
            password: passwordHash,
            height: 175,
            weight: 70,
            role: "admin"
        });
        adminCreated = true;
    }

    return { insertedCount, adminCreated, adminEmail };
}

async function runSeed() {
    await connectDB();
    const result = await ensureSeedData();
    console.log(
        result.insertedCount > 0
            ? `Seeded ${result.insertedCount} foods from foods.json`
            : "All foods from foods.json already exist."
    );
    console.log(
        result.adminCreated
            ? `Created admin user (${result.adminEmail})`
            : `Admin user already exists (${result.adminEmail})`
    );
    await mongoose.disconnect();
}

if (require.main === module) {
    runSeed().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { ensureSeedData, runSeed };
