const DEFAULT_SUPPORT_WHATSAPP = "918056922644";

function getSupportWhatsappNumber() {
    const raw = process.env.SUPPORT_WHATSAPP_NUMBER || DEFAULT_SUPPORT_WHATSAPP;
    const digits = String(raw).replace(/\D/g, "");
    if (digits.length === 10) return `91${digits}`;
    return digits || DEFAULT_SUPPORT_WHATSAPP;
}

function formatDisplayWhatsappNumber(number = getSupportWhatsappNumber()) {
    const digits = String(number).replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
        return `+91 ${digits.slice(2)}`;
    }
    return `+${digits}`;
}

function buildWaLink(text, targetNumber = getSupportWhatsappNumber()) {
    const cleanTarget = String(targetNumber).replace(/\D/g, "");
    return `https://wa.me/${cleanTarget}?text=${encodeURIComponent(text)}`;
}

/**
 * Attempts live delivery via Meta WhatsApp Cloud API when configured,
 * and always returns a ready-to-open wa.me click-to-chat fallback link.
 */
async function dispatchToWhatsapp({ ticketId, name, email, phone, subject, message }) {
    const targetNumber = getSupportWhatsappNumber();
    const shortId = String(ticketId).slice(-6).toUpperCase();
    const formattedBody = [
        `[Nutrify Support #${shortId}]`,
        `From: ${name} (${email}${phone ? `, ${phone}` : ""})`,
        `Subject: ${subject}`,
        `Message: ${message}`
    ].join("\n");

    const waLink = buildWaLink(formattedBody, targetNumber);
    const token = process.env.WHATSAPP_CLOUD_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!token || !phoneNumberId) {
        return {
            mode: "wa_link",
            status: "wa_link_ready",
            externalMessageId: "",
            waLink,
            error: ""
        };
    }

    try {
        const endpoint = `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`;
        const res = await fetch(endpoint, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                to: targetNumber,
                type: "text",
                text: { body: formattedBody }
            })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            return {
                mode: "wa_link",
                status: "cloud_api_failed",
                externalMessageId: "",
                waLink,
                error: data?.error?.message || `HTTP ${res.status}`
            };
        }

        return {
            mode: "cloud_api",
            status: "sent",
            externalMessageId: data?.messages?.[0]?.id || "",
            waLink,
            error: ""
        };
    } catch (err) {
        return {
            mode: "wa_link",
            status: "cloud_api_error",
            externalMessageId: "",
            waLink,
            error: err.message
        };
    }
}

module.exports = {
    getSupportWhatsappNumber,
    formatDisplayWhatsappNumber,
    buildWaLink,
    dispatchToWhatsapp
};
