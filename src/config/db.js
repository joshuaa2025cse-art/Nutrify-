const mongoose = require("mongoose");

async function connectDB(uri = process.env.MONGO_URL) {
    if (!uri) {
        throw new Error("MONGO_URL environment variable is not defined");
    }
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }
    await mongoose.connect(uri);
    return mongoose.connection;
}

module.exports = { connectDB };
