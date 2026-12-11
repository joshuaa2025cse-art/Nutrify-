const mongoose = require('mongoose');

const replySchema = new mongoose.Schema({
    sender: {
        type: String,
        enum: ["user", "support", "whatsapp"],
        required: true
    },
    senderName: {
        type: String,
        default: "User"
    },
    body: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    channel: {
        type: String,
        enum: ["app", "whatsapp"],
        default: "app"
    },
    externalMessageId: {
        type: String,
        default: ""
    }
}, { timestamps: true });

const contactSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        default: null,
        index: true
    },
    name: {
        type: String,
        required: [true, "Name is required"],
        trim: true,
        minlength: 2
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        trim: true,
        lowercase: true
    },
    phone: {
        type: String,
        trim: true,
        default: ""
    },
    whatsappTarget: {
        type: String,
        default: () => process.env.SUPPORT_WHATSAPP_NUMBER || "918056922644"
    },
    subject: {
        type: String,
        required: [true, "Subject is required"],
        trim: true,
        maxlength: 140
    },
    message: {
        type: String,
        required: [true, "Message is required"],
        trim: true,
        maxlength: 2000
    },
    whatsappDelivery: {
        mode: { type: String, enum: ["cloud_api", "wa_link", "pending"], default: "wa_link" },
        status: { type: String, default: "ready" },
        externalMessageId: { type: String, default: "" },
        waLink: { type: String, default: "" },
        error: { type: String, default: "" }
    },
    replies: {
        type: [replySchema],
        default: []
    },
    status: {
        type: String,
        enum: ["open", "in_progress", "resolved"],
        default: "open"
    }
}, { timestamps: true });

const contactModel = mongoose.model("contacts", contactSchema);
module.exports = contactModel;
