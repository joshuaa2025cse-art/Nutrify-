const express = require("express");
const contactController = require("../controllers/contactController");
const { verifyAccessToken } = require("../utils/tokens");
const { asyncHandler } = require("../middleware/auth");
const { validateBody } = require("../middleware/validate");

const router = express.Router();

function optionalAuth(req, _res, next) {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith("Bearer ")) {
        try {
            req.user = verifyAccessToken(auth.slice(7).trim());
        } catch (_err) {
            req.user = null;
        }
    }
    next();
}

router.post(
    "/",
    optionalAuth,
    validateBody({
        name: { required: true, type: "string", minLength: 2, maxLength: 100 },
        email: { required: true, type: "string", email: true },
        subject: { required: true, type: "string", minLength: 2, maxLength: 140 },
        message: { required: true, type: "string", minLength: 2, maxLength: 2000 }
    }),
    asyncHandler(contactController.submitContact)
);

router.get("/my-tickets", optionalAuth, asyncHandler(contactController.listMyTickets));
router.get("/tickets/:id", optionalAuth, asyncHandler(contactController.getTicketThread));
router.post(
    "/tickets/:id/reply",
    optionalAuth,
    validateBody({
        message: { required: true, type: "string", minLength: 1, maxLength: 2000 }
    }),
    asyncHandler(contactController.postUserReply)
);

router.get("/webhook/whatsapp", contactController.verifyWhatsappWebhook);
router.post("/webhook/whatsapp", asyncHandler(contactController.receiveWhatsappWebhook));

module.exports = router;
