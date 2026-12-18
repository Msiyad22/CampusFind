const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
router.use(authenticateToken);

function validId(id) {
  return mongoose.isValidObjectId(id);
}

function handleError(res, error) {
  if (error?.name === "CastError" || error?.name === "ValidationError") return res.status(400).json({ message: error.message });
  return res.status(500).json({ message: "Unable to process notifications" });
}

router.get("/", async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { recipient: req.user.id };
  if (req.query.unreadOnly === "true") filter.isRead = false;
  try {
    const notifications = await Notification.find(filter)
      .populate("item", "itemName reportType status")
      .populate("claim", "status")
      .sort({ createdAt: -1 })
      .limit(limit);
    return res.status(200).json({ notifications });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/unread-count", async (req, res) => {
  try {
    const count = await Notification.countDocuments({ recipient: req.user.id, isRead: false });
    return res.status(200).json({ count });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/:id/read", async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid notification ID" });
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    return res.status(200).json({ notification });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/read-all", async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.status(200).json({ updatedCount: result.modifiedCount });
  } catch (error) {
    return handleError(res, error);
  }
});

module.exports = router;
