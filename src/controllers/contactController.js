const contactModel = require("../../Schemas/contactSchema");
const {
    dispatchToWhatsapp,
    formatDisplayWhatsappNumber,
    getSupportWhatsappNumber
} = require("../services/whatsappService");

async function submitContact(req, res) {
    const { name, email, phone, subject, message } = req.body || {};
    if (!name || !email || !subject || !message) {
        return res.status(400).json({ message: "Name, email, subject, and message are required" });
    }

    const supportNumber = getSupportWhatsappNumber();
    const ticket = await contactModel.create({
        userId: req.user?.id || null,
        name,
        email,
        phone: phone || "",
        whatsappTarget: supportNumber,
        subject,
        message,
        replies: [
            {
                sender: "user",
                senderName: name,
                body: message,
                channel: "app"
            }
        ]
    });

    const delivery = await dispatchToWhatsapp({
        ticketId: ticket._id,
        name,
        email,
        phone,
        subject,
        message
    });

    ticket.whatsappDelivery = delivery;
    await ticket.save();

    return res.status(201).json({
        message:
            delivery.mode === "cloud_api"
                ? `Message delivered to WhatsApp (${formatDisplayWhatsappNumber(supportNumber)}). Replies will appear in this chat.`
                : `Ticket saved! Click "Send via WhatsApp (${formatDisplayWhatsappNumber(supportNumber)})" to open WhatsApp directly, and replies will sync to this chat.`,
        ticket,
        whatsappTarget: formatDisplayWhatsappNumber(supportNumber),
        waLink: delivery.waLink,
        deliveryMode: delivery.mode
    });
}

async function listMyTickets(req, res) {
    const query = req.user
        ? { $or: [{ userId: req.user.id }, { email: String(req.user.email || "").toLowerCase() }] }
        : null;

    if (!query) {
        const idsParam = req.query.ids;
        if (!idsParam) {
            return res.status(200).json({ items: [], whatsappTarget: formatDisplayWhatsappNumber() });
        }
        const ids = String(idsParam)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20);
        const items = await contactModel.find({ _id: { $in: ids } }).sort({ updatedAt: -1 });
        return res.status(200).json({ items, whatsappTarget: formatDisplayWhatsappNumber() });
    }

    const items = await contactModel.find(query).sort({ updatedAt: -1 }).limit(25);
    return res.status(200).json({ items, whatsappTarget: formatDisplayWhatsappNumber() });
}

async function getTicketThread(req, res) {
    const ticket = await contactModel.findById(req.params.id);
    if (!ticket) {
        return res.status(404).json({ message: "Support chat not found" });
    }

    if (req.user) {
        const isOwner =
            req.user.role === "admin" ||
            String(ticket.userId) === String(req.user.id) ||
            ticket.email === String(req.user.email || "").toLowerCase();
        if (!isOwner) {
            return res.status(403).json({ message: "Forbidden" });
        }
    }

    return res.status(200).json({ ticket });
}

async function postUserReply(req, res) {
    const { message } = req.body || {};
    if (!message || !String(message).trim()) {
        return res.status(400).json({ message: "Message body is required" });
    }

    const ticket = await contactModel.findById(req.params.id);
    if (!ticket) {
        return res.status(404).json({ message: "Support chat not found" });
    }

    if (req.user) {
        const isOwner =
            req.user.role === "admin" ||
            String(ticket.userId) === String(req.user.id) ||
            ticket.email === String(req.user.email || "").toLowerCase();
        if (!isOwner) {
            return res.status(403).json({ message: "Forbidden" });
        }
    }

    const cleanBody = String(message).trim();
    ticket.replies.push({
        sender: "user",
        senderName: ticket.name,
        body: cleanBody,
        channel: "app"
    });
    if (ticket.status === "resolved") {
        ticket.status = "open";
    }

    const delivery = await dispatchToWhatsapp({
        ticketId: ticket._id,
        name: ticket.name,
        email: ticket.email,
        phone: ticket.phone,
        subject: ticket.subject,
        message: cleanBody
    });
    ticket.whatsappDelivery = delivery;
    await ticket.save();

    return res.status(200).json({
        message: "Reply sent",
        ticket,
        waLink: delivery.waLink
    });
}

function verifyWhatsappWebhook(req, res) {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    const expected = process.env.WHATSAPP_VERIFY_TOKEN || "nutrify-whatsapp-verify";

    if (mode === "subscribe" && token === expected) {
        return res.status(200).send(challenge);
    }
    return res.status(403).json({ message: "Webhook verification failed" });
}

/**
 * Receives incoming WhatsApp replies (Meta Cloud API webhook shape or direct JSON `{ ticketId, body, from }`)
 * and appends them directly to the user's in-app Contact Us chat thread.
 */
async function receiveWhatsappWebhook(req, res) {
    const payload = req.body || {};

    let incomingText = "";
    let fromNumber = "";
    let externalId = "";
    let explicitTicketId = payload.ticketId || "";

    const metaMsg = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (metaMsg) {
        incomingText = metaMsg?.text?.body || "";
        fromNumber = metaMsg?.from || "";
        externalId = metaMsg?.id || "";
    } else if (payload.body || payload.text || payload.message) {
        incomingText = String(payload.body || payload.text || payload.message).trim();
        fromNumber = String(payload.from || getSupportWhatsappNumber());
        externalId = String(payload.externalMessageId || "");
    }

    if (!incomingText) {
        return res.status(200).json({ received: true, ignored: "No text body" });
    }

    let ticket = null;
    if (explicitTicketId) {
        ticket = await contactModel.findById(explicitTicketId).catch(() => null);
    }
    if (!ticket) {
        const tagMatch = /#([A-F0-9]{6})/i.exec(incomingText);
        if (tagMatch) {
            const suffix = tagMatch[1].toLowerCase();
            const recent = await contactModel.find().sort({ updatedAt: -1 }).limit(40);
            ticket = recent.find((t) => String(t._id).toLowerCase().endsWith(suffix)) || null;
        }
    }
    if (!ticket) {
        ticket = await contactModel.findOne({ status: { $ne: "resolved" } }).sort({ updatedAt: -1 });
    }
    if (!ticket) {
        return res.status(404).json({ message: "No matching active support chat found" });
    }

    ticket.replies.push({
        sender: "whatsapp",
        senderName: `WhatsApp (${formatDisplayWhatsappNumber(fromNumber || getSupportWhatsappNumber())})`,
        body: incomingText,
        channel: "whatsapp",
        externalMessageId: externalId
    });
    ticket.status = "in_progress";
    await ticket.save();

    return res.status(200).json({
        received: true,
        ticketId: ticket._id,
        repliesCount: ticket.replies.length
    });
}

module.exports = {
    submitContact,
    listMyTickets,
    getTicketThread,
    postUserReply,
    verifyWhatsappWebhook,
    receiveWhatsappWebhook
};
