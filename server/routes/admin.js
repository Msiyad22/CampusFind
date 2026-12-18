const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Item = require("../models/Item");
const Claim = require("../models/Claim");
const authenticateToken = require("../middleware/auth");
const { requireAdmin } = require("../middleware/auth");
const { deleteImage } = require("../services/cloudinary");
const { notifyReportRemoved } = require("../services/notifications");

const router = express.Router();
const pageSizeLimit = 100;

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(pageSizeLimit, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function respondError(res, error, fallback = "Unable to process administrator request") {
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (error?.code === "CLOUDINARY_NOT_CONFIGURED") {
    return res.status(503).json({ message: "Image uploads are not configured" });
  }
  if (error?.code === "CLOUDINARY_DELETE_FAILED") {
    return res.status(502).json({ message: error.message });
  }
  return res.status(500).json({ message: fallback });
}

function pageResponse(data, total, page, limit) {
  return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

router.use(authenticateToken, requireAdmin);

router.get("/stats", async (req, res) => {
  try {
    const [totalUsers, lostItems, foundItems, pendingClaims, resolvedItems] = await Promise.all([
      User.countDocuments(),
      Item.countDocuments({ reportType: "Lost", moderationStatus: { $ne: "Removed" } }),
      Item.countDocuments({ reportType: "Found", moderationStatus: { $ne: "Removed" } }),
      Claim.countDocuments({ status: "Pending" }),
      Item.countDocuments({ status: "Resolved", moderationStatus: { $ne: "Removed" } }),
    ]);
    return res.status(200).json({ stats: { totalUsers, lostItems, foundItems, pendingClaims, resolvedItems } });
  } catch (error) {
    return respondError(res, error, "Unable to retrieve dashboard statistics");
  }
});

router.get("/users", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (search.length > 100) return res.status(400).json({ message: "User search must be at most 100 characters" });
  const filter = search ? { $or: [{ name: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { email: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }] } : {};
  try {
    const [users, total] = await Promise.all([
      User.find(filter).select("name email role isActive createdAt").sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return res.status(200).json(pageResponse({ users }, total, page, limit));
  } catch (error) {
    return respondError(res, error, "Unable to retrieve users");
  }
});

async function findTargetUser(req, res) {
  if (!isValidId(req.params.id)) {
    res.status(400).json({ message: "Invalid user ID" });
    return null;
  }
  const user = await User.findById(req.params.id).select("name email role isActive");
  if (!user) {
    res.status(404).json({ message: "User not found" });
    return null;
  }
  return user;
}

router.patch("/users/:id/deactivate", async (req, res) => {
  try {
    const user = await findTargetUser(req, res);
    if (!user) return;
    if (user._id.toString() === req.user.id) return res.status(409).json({ message: "You cannot deactivate your own account" });
    if (user.role === "admin" && user.isActive) {
      const activeAdmins = await User.countDocuments({ role: "admin", isActive: { $ne: false } });
      if (activeAdmins <= 1) return res.status(409).json({ message: "The last active administrator cannot be deactivated" });
    }
    user.isActive = false;
    await user.save({ validateModifiedOnly: true });
    return res.status(200).json({ user });
  } catch (error) {
    return respondError(res, error, "Unable to deactivate user");
  }
});

router.patch("/users/:id/reactivate", async (req, res) => {
  try {
    const user = await findTargetUser(req, res);
    if (!user) return;
    user.isActive = true;
    await user.save({ validateModifiedOnly: true });
    return res.status(200).json({ user });
  } catch (error) {
    return respondError(res, error, "Unable to reactivate user");
  }
});

router.get("/items", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.type && ["Lost", "Found"].includes(req.query.type)) filter.reportType = req.query.type;
  if (req.query.status && ["Open", "Resolved"].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) {
    if (typeof req.query.q !== "string" || req.query.q.trim().length > 100) return res.status(400).json({ message: "Report search must be at most 100 characters" });
    const escaped = req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ itemName: new RegExp(escaped, "i") }, { description: new RegExp(escaped, "i") }];
  }
  try {
    const [items, total] = await Promise.all([
      Item.find(filter).populate("reportedBy", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit),
      Item.countDocuments(filter),
    ]);
    return res.status(200).json(pageResponse({ items }, total, page, limit));
  } catch (error) {
    return respondError(res, error, "Unable to retrieve item reports");
  }
});

router.delete("/items/:id", async (req, res) => {
  if (!isValidId(req.params.id)) return res.status(400).json({ message: "Invalid item report ID" });
  try {
    const item = await Item.findById(req.params.id).select("+imagePublicId");
    if (!item) return res.status(404).json({ message: "Item report not found" });
    item.moderationStatus = "Removed";
    item.removedAt = new Date();
    item.removedBy = req.user.id;
    item.removalReason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : undefined;
    await item.save({ validateModifiedOnly: true });
    await notifyReportRemoved({ item, adminId: req.user.id });
    return res.status(200).json({ message: "Item report removed from public listings", item });
  } catch (error) {
    return respondError(res, error, "Unable to remove item report");
  }
});

router.get("/claims", async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) {
    if (!["Pending", "Approved", "Rejected", "Returned"].includes(req.query.status)) return res.status(400).json({ message: "Invalid claim status" });
    filter.status = req.query.status;
  }
  try {
    const [claims, total] = await Promise.all([
      Claim.find(filter)
        .populate({ path: "item", populate: { path: "reportedBy", select: "name email" } })
        .populate("claimant", "name email")
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      Claim.countDocuments(filter),
    ]);
    return res.status(200).json(pageResponse({ claims }, total, page, limit));
  } catch (error) {
    return respondError(res, error, "Unable to retrieve claims");
  }
});

module.exports = router;
