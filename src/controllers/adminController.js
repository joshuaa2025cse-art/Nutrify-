const userModel = require("../../Schemas/userSchema");
const foodModel = require("../../Schemas/foodSchema");
const trackModel = require("../../Schemas/trackSchema");
const contactModel = require("../../Schemas/contactSchema");

async function getAdminOverview(_req, res) {
    const todayKey = new Date().toISOString().slice(0, 10);

    const [
        totalUsers,
        activeUsers,
        totalFoods,
        totalTracks,
        tracksToday,
        openTickets,
        topFoods,
        recentUsers
    ] = await Promise.all([
        userModel.countDocuments(),
        userModel.countDocuments({ isActive: { $ne: false } }),
        foodModel.countDocuments(),
        trackModel.countDocuments(),
        trackModel.countDocuments({ dateKey: todayKey }),
        contactModel.countDocuments({ status: "open" }),
        trackModel.aggregate([
            { $group: { _id: "$foodId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 },
            {
                $lookup: {
                    from: "foods",
                    localField: "_id",
                    foreignField: "_id",
                    as: "food"
                }
            },
            { $unwind: { path: "$food", preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    foodId: "$_id",
                    count: 1,
                    name: "$food.name",
                    category: "$food.category",
                    calories: "$food.calories"
                }
            }
        ]),
        userModel.find().sort({ createdAt: -1 }).limit(5)
    ]);

    return res.status(200).json({
        metrics: {
            totalUsers,
            activeUsers,
            totalFoods,
            totalTracks,
            tracksToday,
            openTickets
        },
        topFoods,
        recentUsers
    });
}

async function listUsers(req, res) {
    const filter = {};
    if (req.query.role && req.query.role !== "All") {
        filter.role = req.query.role;
    }
    if (req.query.search) {
        const regex = { $regex: String(req.query.search).trim(), $options: "i" };
        filter.$or = [{ name: regex }, { email: regex }, { username: regex }];
    }

    const users = await userModel.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({ items: users, count: users.length });
}

async function updateUserByAdmin(req, res) {
    const updates = {};
    if (req.body.role && ["student", "admin", "user"].includes(req.body.role)) {
        updates.role = req.body.role;
    }
    if (typeof req.body.isActive === "boolean") {
        updates.isActive = req.body.isActive;
    }
    if (req.body.dailyCalorieGoal !== undefined) {
        updates.dailyCalorieGoal = req.body.dailyCalorieGoal;
    }

    const updated = await userModel.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true, runValidators: true }
    );
    if (!updated) {
        return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ message: "User updated", user: updated });
}

async function deleteUserByAdmin(req, res) {
    if (String(req.params.id) === String(req.user.id)) {
        return res.status(400).json({ message: "Admin cannot delete their own active account" });
    }
    const deleted = await userModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
        return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ message: "User deleted" });
}

async function listContacts(_req, res) {
    const tickets = await contactModel.find().sort({ createdAt: -1 });
    return res.status(200).json({ items: tickets, count: tickets.length });
}

async function updateContactStatus(req, res) {
    const { status } = req.body || {};
    if (!["open", "in_progress", "resolved"].includes(status)) {
        return res.status(400).json({ message: "Invalid ticket status" });
    }
    const updated = await contactModel.findByIdAndUpdate(
        req.params.id,
        { $set: { status } },
        { new: true }
    );
    if (!updated) {
        return res.status(404).json({ message: "Contact ticket not found" });
    }
    return res.status(200).json({ message: "Ticket updated", ticket: updated });
}

async function replyToContactTicket(req, res) {
    const { message, channel } = req.body || {};
    if (!message || !String(message).trim()) {
        return res.status(400).json({ message: "Reply message is required" });
    }

    const ticket = await contactModel.findById(req.params.id);
    if (!ticket) {
        return res.status(404).json({ message: "Contact ticket not found" });
    }

    const viaWhatsapp = channel === "whatsapp";
    ticket.replies.push({
        sender: viaWhatsapp ? "whatsapp" : "support",
        senderName: viaWhatsapp ? "WhatsApp (+91 8056922644)" : "Nutrify Support",
        body: String(message).trim(),
        channel: viaWhatsapp ? "whatsapp" : "app"
    });
    if (ticket.status === "open") {
        ticket.status = "in_progress";
    }
    await ticket.save();

    return res.status(200).json({
        message: "Reply sent to user in-app chat",
        ticket
    });
}

module.exports = {
    getAdminOverview,
    listUsers,
    updateUserByAdmin,
    deleteUserByAdmin,
    listContacts,
    updateContactStatus,
    replyToContactTicket
};
