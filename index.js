require("dotenv").config();
const { connectDB } = require("./src/config/db");
const { createApp } = require("./src/app");
const { ensureSeedData } = require("./src/utils/seed");

const app = createApp();
const port = Number(process.env.PORT || process.env.port || 3000);

if (require.main === module) {
    connectDB()
        .then(async () => {
            console.log("mongodb connected successfully");
            if (process.env.AUTO_SEED !== "false") {
                await ensureSeedData().catch((err) => console.error("Auto-seed warning:", err.message));
            }
            app.listen(port, () => {
                console.log(`Nutrify Super Backend is running on http://localhost:${port}`);
            });
        })
        .catch((err) => {
            console.error("Failed to connect to MongoDB:", err.message);
            process.exit(1);
        });
}

module.exports = app;
