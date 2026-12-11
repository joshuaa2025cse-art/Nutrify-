process.env.NODE_ENV = "test";
process.env.secret_Key = "test-secret-key-nutrify";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const bcrypt = require("bcrypt");

const {
    normalizeDate,
    getWeekDates,
    calculateBMI,
    calculateDailyCalorieGoal,
    scaleFoodNutrition,
    sumNutrition
} = require("../src/utils/nutrition");
const {
    signAccessToken,
    verifyAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    generateResetToken,
    hashValue
} = require("../src/utils/tokens");
const { createApp } = require("../src/app");

const userModel = require("../Schemas/userSchema");
const foodModel = require("../Schemas/foodSchema");
const trackModel = require("../Schemas/trackSchema");
const recipeModel = require("../Schemas/recipeSchema");
const contactModel = require("../Schemas/contactSchema");
const { waterModel, weightModel } = require("../Schemas/progressSchema");

function startTestServer() {
    const app = createApp();
    const server = http.createServer(app);
    return new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            resolve({
                server,
                baseUrl: `http://127.0.0.1:${addr.port}`
            });
        });
    });
}

test("Nutrition utilities: date normalization, week Mon-Sun, BMI, TDEE, and scaling", () => {
    const pair1 = normalizeDate("2026-12-10");
    assert.deepEqual(pair1, { dateKey: "2026-12-10", legacyDate: "10/12/2026" });

    const pair2 = normalizeDate("8/12/2026");
    assert.deepEqual(pair2, { dateKey: "2026-12-08", legacyDate: "8/12/2026" });

    const week = getWeekDates("2026-12-10");
    assert.equal(week.length, 7);
    assert.equal(week[0].dayLabel, "Mon");
    assert.equal(week[6].dayLabel, "Sun");
    assert.equal(week[0].dateKey, "2026-12-07");
    assert.equal(week[6].dateKey, "2026-12-13");

    const bmi = calculateBMI(70, 175);
    assert.equal(bmi.bmi, 22.86);
    assert.equal(bmi.category, "Normal");

    const goal = calculateDailyCalorieGoal({
        weight: 70,
        height: 175,
        age: 26,
        gender: "male",
        activityLevel: "moderate",
        goal: "maintain"
    });
    assert.equal(goal, 2587);

    const scaled = scaleFoodNutrition(
        { servingSize: 200, calories: 300, protein: 20, carbs: 30, fats: 10, fiber: 4, sugar: 2, sodium: 400 },
        100
    );
    assert.equal(scaled.calories, 150);
    assert.equal(scaled.protein, 10);

    const totals = sumNutrition([{ nutrition: scaled }, { nutrition: scaled }]);
    assert.equal(totals.calories, 300);
    assert.equal(totals.protein, 20);
});

test("Token utilities: JWT sign/verify and reset token hashing", () => {
    const fakeUser = { _id: "507f1f77bcf86cd799439011", role: "admin", email: "a@b.com", username: "ab" };
    const access = signAccessToken(fakeUser);
    const decoded = verifyAccessToken(access);
    assert.equal(decoded.id, fakeUser._id);
    assert.equal(decoded.role, "admin");

    const refresh = signRefreshToken(fakeUser);
    const decodedRefresh = verifyRefreshToken(refresh);
    assert.equal(decodedRefresh.type, "refresh");

    const { rawToken, tokenHash } = generateResetToken();
    assert.equal(hashValue(rawToken), tokenHash);
});

test("HTTP API & Split-Screen UI integration", async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    // 1. React build or API root is served
    const uiRes = await fetch(`${baseUrl}/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.match(html, /Nutrify|root/);

    // 2. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, "ok");

    // 3. Unauthenticated access rejected
    const unauthRes = await fetch(`${baseUrl}/api/analytics/summary`);
    assert.equal(unauthRes.status, 401);

    // Stub DB models cleanly for in-memory end-to-end route verification
    const passwordHash = await bcrypt.hash("Password@123", 10);
    const mockUser = {
        _id: "507f1f77bcf86cd799439011",
        name: "Karthiga",
        username: "karthiga",
        email: "karthiga@nutrify.app",
        password: passwordHash,
        age: 24,
        height: 165,
        weight: 60,
        gender: "female",
        activityLevel: "moderate",
        goal: "maintain",
        role: "student",
        isActive: true,
        refreshTokens: [],
        save: async () => mockUser,
        toJSON() {
            const copy = { ...this };
            delete copy.password;
            delete copy.refreshTokens;
            delete copy.save;
            delete copy.toJSON;
            return copy;
        }
    };

    const mockFood = {
        _id: "507f1f77bcf86cd799439022",
        name: "Paneer Tikka",
        category: "Indian Dishes",
        servingSize: 200,
        servingUnit: "g",
        calories: 290,
        protein: 19,
        carbs: 8,
        fats: 20,
        fiber: 2,
        sugar: 3,
        sodium: 380
    };

    const mockTracks = [
        {
            _id: "507f1f77bcf86cd799439033",
            userId: mockUser._id,
            foodId: mockFood,
            date: "10/12/2026",
            dateKey: "2026-12-10",
            mealType: "Lunch",
            quantity: 200,
            nutrition: { calories: 290, protein: 19, carbs: 8, fats: 20, fiber: 2, sugar: 3, sodium: 380 }
        }
    ];

    const origUserFindOne = userModel.findOne;
    const origUserFindById = userModel.findById;
    const origFoodFind = foodModel.find;
    const origFoodFindById = foodModel.findById;
    const origTrackCreate = trackModel.create;
    const origTrackInsertMany = trackModel.insertMany;
    const origTrackFind = trackModel.find;
    const origTrackFindById = trackModel.findById;
    const origTrackDistinct = trackModel.distinct;
    const origRecipeFind = recipeModel.find;
    const origRecipeCreate = recipeModel.create;
    const origRecipeFindById = recipeModel.findById;
    const origWaterFind = waterModel.find;
    const origWeightCount = weightModel.countDocuments;
    const origContactCreate = contactModel.create;
    const origContactFindById = contactModel.findById;
    const origContactFindOne = contactModel.findOne;

    t.after(() => {
        userModel.findOne = origUserFindOne;
        userModel.findById = origUserFindById;
        foodModel.find = origFoodFind;
        foodModel.findById = origFoodFindById;
        trackModel.create = origTrackCreate;
        trackModel.insertMany = origTrackInsertMany;
        trackModel.find = origTrackFind;
        trackModel.findById = origTrackFindById;
        trackModel.distinct = origTrackDistinct;
        recipeModel.find = origRecipeFind;
        recipeModel.create = origRecipeCreate;
        recipeModel.findById = origRecipeFindById;
        waterModel.find = origWaterFind;
        weightModel.countDocuments = origWeightCount;
        contactModel.create = origContactCreate;
        contactModel.findById = origContactFindById;
        contactModel.findOne = origContactFindOne;
    });

    userModel.findOne = async () => mockUser;
    userModel.findById = async () => mockUser;
    foodModel.find = () => {
        const arr = [mockFood];
        arr.limit = async () => [mockFood];
        return arr;
    };
    foodModel.findById = async () => mockFood;
    trackModel.create = async (payload) => ({ ...payload, _id: "507f1f77bcf86cd799439044" });
    trackModel.insertMany = async (docs) => docs;
    trackModel.findById = () => ({ populate: async () => mockTracks[0] });
    trackModel.distinct = async () => ["2026-12-09", "2026-12-10"];
    trackModel.find = () => {
        const arr = [...mockTracks];
        arr.populate = () => {
            const pArr = [...mockTracks];
            pArr.sort = async () => mockTracks;
            return pArr;
        };
        return arr;
    };
    recipeModel.find = () => ({ populate: () => ({ sort: async () => [] }) });
    recipeModel.create = async (payload) => ({ ...payload, _id: "507f1f77bcf86cd799439066" });
    recipeModel.findById = () => ({ populate: async () => ({ _id: "507f1f77bcf86cd799439066", name: "Power Lunch" }) });
    waterModel.find = async () => [{ dateKey: "2026-12-10", amountMl: 500 }];
    weightModel.countDocuments = async () => 1;
    const mockTicket = {
        _id: "507f1f77bcf86cd799439055",
        name: "Karthiga",
        email: "karthiga@nutrify.app",
        subject: "Support",
        message: "Testing Contact Us API",
        status: "open",
        replies: [{ sender: "user", senderName: "Karthiga", body: "Testing Contact Us API", channel: "app" }],
        save: async () => mockTicket
    };
    contactModel.create = async (payload) => Object.assign(mockTicket, payload, { save: async () => mockTicket });
    contactModel.findById = async () => mockTicket;
    contactModel.findOne = () => ({ sort: async () => mockTicket });

    // 4. Login with username (matching "Email or Username" input!)
    const badPwRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "karthiga", password: "WrongPassword" })
    });
    assert.equal(badPwRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "karthiga", password: "Password@123" })
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
    assert.equal(loginData.user.password, undefined);

    // 5. Weekly Mon-Sun bar chart & Category breakdown endpoints
    const weeklyRes = await fetch(`${baseUrl}/api/analytics/weekly?date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(weeklyRes.status, 200);
    const weeklyData = await weeklyRes.json();
    assert.equal(weeklyData.days.length, 7);
    assert.equal(weeklyData.weeklyTotalCalories, 290);

    const catRes = await fetch(`${baseUrl}/api/analytics/categories?range=7d&date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(catRes.status, 200);
    const catData = await catRes.json();
    assert.equal(catData.categories[0].category, "Indian Dishes");
    assert.equal(catData.categories[0].calories, 290);

    // 6. Summary endpoint
    const sumRes = await fetch(`${baseUrl}/api/analytics/summary?date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(sumRes.status, 200);
    const sumData = await sumRes.json();
    assert.equal(sumData.totals.calories, 290);
    assert.equal(sumData.water.intakeMl, 500);

    // 7. Legacy /addfoodtracks bug fix check (creates track, not food)
    const legacyTrackRes = await fetch(`${baseUrl}/addfoodtracks`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${loginData.token}`
        },
        body: JSON.stringify({ foodId: mockFood._id, quantity: 200, mealType: "Lunch" })
    });
    assert.equal(legacyTrackRes.status, 201);

    // 8. Admin route rejects non-admin student user
    const adminRes = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(adminRes.status, 403);

    // 9. Daily Final Result Report endpoint works
    const reportRes = await fetch(`${baseUrl}/api/analytics/daily-report?date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(reportRes.status, 200);
    const reportData = await reportRes.json();
    assert.ok(typeof reportData.score === "number");
    assert.ok(reportData.grade);
    assert.equal(reportData.streakDays, 2);
    assert.ok(Array.isArray(reportData.insights));

    // 10. Persistent data-URI avatar upload endpoint works
    const tinyPngBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const avatarRes = await fetch(`${baseUrl}/api/auth/avatar`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${loginData.token}`
        },
        body: JSON.stringify({ imageData: tinyPngBase64 })
    });
    assert.equal(avatarRes.status, 200);
    const avatarData = await avatarRes.json();
    assert.match(avatarData.avatar, /^data:image\/png;base64,/);

    // 11. Macro Recommender, Consistency Heatmap, Badges, Copy-Day, Recipes & Validation
    const recRes = await fetch(`${baseUrl}/api/analytics/recommendations?date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(recRes.status, 200);
    const recData = await recRes.json();
    assert.ok(Array.isArray(recData.recommendations));

    const conRes = await fetch(`${baseUrl}/api/analytics/consistency?date=2026-12-10`, {
        headers: { Authorization: `Bearer ${loginData.token}` }
    });
    assert.equal(conRes.status, 200);
    const conData = await conRes.json();
    assert.equal(conData.heatmap.length, 90);
    assert.equal(conData.badges.length, 7);

    const copyRes = await fetch(`${baseUrl}/api/tracks/copy-day`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${loginData.token}` },
        body: JSON.stringify({ targetDate: "2026-12-10", sourceDate: "2026-12-09" })
    });
    assert.equal(copyRes.status, 201);

    const recipeRes = await fetch(`${baseUrl}/api/recipes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${loginData.token}` },
        body: JSON.stringify({ name: "Power Lunch", mealType: "Lunch", ingredients: [{ foodId: mockFood._id, grams: 200 }] })
    });
    assert.equal(recipeRes.status, 201);

    const badWaterRes = await fetch(`${baseUrl}/api/progress/water`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${loginData.token}` },
        body: JSON.stringify({ amountMl: -50 })
    });
    assert.equal(badWaterRes.status, 400);

    // 12. Contact Us + WhatsApp 8056922644 + Webhook Reply -> In-App Chat works
    const contactRes = await fetch(`${baseUrl}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Karthiga",
            email: "karthiga@nutrify.app",
            subject: "Support",
            message: "Testing Contact Us API"
        })
    });
    assert.equal(contactRes.status, 201);
    const contactData = await contactRes.json();
    assert.equal(contactData.whatsappTarget, "+91 8056922644");
    assert.match(contactData.waLink, /^https:\/\/wa\.me\/918056922644\?text=/);

    const webhookRes = await fetch(`${baseUrl}/api/contact/webhook/whatsapp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            ticketId: contactData.ticket._id,
            from: "918056922644",
            body: "Hi Karthiga, reply from WhatsApp 8056922644!"
        })
    });
    assert.equal(webhookRes.status, 200);
    const webhookData = await webhookRes.json();
    assert.equal(webhookData.received, true);
    assert.equal(webhookData.repliesCount, 2);
});
