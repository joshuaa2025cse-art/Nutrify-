const express = require("express");
const adminController = require("../controllers/adminController");
const { authenticate, requireAdmin, asyncHandler } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get("/overview", asyncHandler(adminController.getAdminOverview));
router.get("/users", asyncHandler(adminController.listUsers));
router.patch("/users/:id", asyncHandler(adminController.updateUserByAdmin));
router.delete("/users/:id", asyncHandler(adminController.deleteUserByAdmin));
router.get("/contacts", asyncHandler(adminController.listContacts));
router.patch("/contacts/:id", asyncHandler(adminController.updateContactStatus));
router.post("/contacts/:id/reply", asyncHandler(adminController.replyToContactTicket));

module.exports = router;
