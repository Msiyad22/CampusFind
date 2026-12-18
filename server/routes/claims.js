const express = require("express");
const mongoose = require("mongoose");
const Claim = require("../models/Claim");
const Item = require("../models/Item");
const authenticateToken = require("../middleware/auth");
const { notifyClaimSubmitted, notifyClaimDecision } = require("../services/notifications");

const router = express.Router();

function validId(value) {
  return mongoose.isValidObjectId(value);
}

function handleError(res, error) {
  if (error?.code === 11000) {
    return res.status(409).json({ message: "A claim already exists or another claim has already been approved for this item" });
  }
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: "Unable to process claim" });
}

function claimQuery() {
  return Claim.find()
    .populate({ path: "item", populate: { path: "reportedBy", select: "name" } })
    .populate("claimant", "name email")
    .sort({ createdAt: -1 });
}

router.use(authenticateToken);

router.post("/", async (req, res) => {
  const { itemId, ownershipDescription } = req.body || {};
  if (!validId(itemId)) return res.status(400).json({ message: "A valid item ID is required" });
  if (typeof ownershipDescription !== "string" || ownershipDescription.trim().length < 10 || ownershipDescription.trim().length > 2000) {
    return res.status(400).json({ message: "Ownership details must be between 10 and 2000 characters" });
  }

  try {
    const item = await Item.findById(itemId).select("itemName reportType status reportedBy");
    if (!item) return res.status(404).json({ message: "Item report not found" });
    if (item.reportType !== "Found" || item.status !== "Open" || item.moderationStatus === "Removed") {
      return res.status(409).json({ message: "Only open found items can be claimed" });
    }
    if (item.reportedBy.toString() === req.user.id) {
      return res.status(403).json({ message: "You cannot claim your own item report" });
    }

    const claim = await Claim.create({
      item: item._id,
      claimant: req.user.id,
      ownershipDescription: ownershipDescription.trim(),
    });
    await claim.populate([
      { path: "item", populate: { path: "reportedBy", select: "name" } },
      { path: "claimant", select: "name email" },
    ]);
    await notifyClaimSubmitted({ claim, item });
    return res.status(201).json({ claim });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/mine", async (req, res) => {
  try {
    const claims = await claimQuery().where({ claimant: req.user.id });
    return res.status(200).json({ claims });
  } catch (error) {
    return handleError(res, error);
  }
});

router.get("/received", async (req, res) => {
  try {
    const items = await Item.find({ reportedBy: req.user.id }).select("_id");
    const claims = await claimQuery().where({ item: { $in: items.map((item) => item._id) } });
    return res.status(200).json({ claims });
  } catch (error) {
    return handleError(res, error);
  }
});

async function findClaimForReporter(req, res) {
  if (!validId(req.params.id)) {
    res.status(400).json({ message: "Invalid claim ID" });
    return null;
  }
  const claim = await Claim.findById(req.params.id).populate("item", "itemName reportType status moderationStatus reportedBy");
  if (!claim) {
    res.status(404).json({ message: "Claim not found" });
    return null;
  }
  if (claim.item.reportedBy.toString() !== req.user.id) {
    res.status(403).json({ message: "Only the item reporter can manage this claim" });
    return null;
  }
  return claim;
}

router.patch("/:id/approve", async (req, res) => {
  try {
    const claim = await findClaimForReporter(req, res);
    if (!claim) return;
    if (claim.status !== "Pending") return res.status(409).json({ message: "Only pending claims can be approved" });
    if (claim.item.reportType !== "Found" || claim.item.status !== "Open" || claim.item.moderationStatus === "Removed") {
      return res.status(409).json({ message: "Only open found items can have claims approved" });
    }
    if (await Claim.exists({ item: claim.item._id, status: "Approved" })) {
      return res.status(409).json({ message: "Another claim has already been approved for this item" });
    }
    const approved = await Claim.findOneAndUpdate(
      { _id: claim._id, status: "Pending" },
      { $set: { status: "Approved" } },
      { returnDocument: "after", runValidators: true }
    );
    if (!approved) return res.status(409).json({ message: "Claim is no longer pending" });
    await approved.populate([
      { path: "item", populate: { path: "reportedBy", select: "name" } },
      { path: "claimant", select: "name email" },
    ]);
    await notifyClaimDecision({ claim: approved, item: claim.item, type: "ClaimApproved" });
    return res.status(200).json({ claim: approved });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/:id/reject", async (req, res) => {
  try {
    const claim = await findClaimForReporter(req, res);
    if (!claim) return;
    if (claim.status !== "Pending") return res.status(409).json({ message: "Only pending claims can be rejected" });
    const rejected = await Claim.findOneAndUpdate(
      { _id: claim._id, status: "Pending" },
      { $set: { status: "Rejected" } },
      { returnDocument: "after", runValidators: true }
    );
    if (!rejected) return res.status(409).json({ message: "Claim is no longer pending" });
    await rejected.populate([
      { path: "item", populate: { path: "reportedBy", select: "name" } },
      { path: "claimant", select: "name email" },
    ]);
    await notifyClaimDecision({ claim: rejected, item: claim.item, type: "ClaimRejected" });
    return res.status(200).json({ claim: rejected });
  } catch (error) {
    return handleError(res, error);
  }
});

router.patch("/:id/return", async (req, res) => {
  const session = await mongoose.startSession();
  try {
    let returned;
    let returnedItem;
    await session.withTransaction(async () => {
      const claim = await Claim.findById(req.params.id).populate("item", "itemName campusLocation status moderationStatus reportedBy").session(session);
      if (!claim) throw Object.assign(new Error("Claim not found"), { statusCode: 404 });
      if (claim.item.reportedBy.toString() !== req.user.id) throw Object.assign(new Error("Only the item reporter can manage this claim"), { statusCode: 403 });
      if (claim.status !== "Approved") throw Object.assign(new Error("Only approved claims can be marked as returned"), { statusCode: 409 });
      if (claim.item.status !== "Open" || claim.item.moderationStatus === "Removed") throw Object.assign(new Error("Only claims for visible open items can be marked as returned"), { statusCode: 409 });
      returnedItem = claim.item;
      returned = await Claim.findOneAndUpdate(
        { _id: claim._id, status: "Approved" },
        { $set: { status: "Returned" } },
        { returnDocument: "after", session, runValidators: true }
      );
      await Item.updateOne({ _id: claim.item._id, status: "Open" }, { $set: { status: "Resolved" } }, { session });
    });
    await returned.populate([
      { path: "item", populate: { path: "reportedBy", select: "name" } },
      { path: "claimant", select: "name email" },
    ]);
    await notifyClaimDecision({ claim: returned, item: returnedItem, type: "ClaimReturned" });
    return res.status(200).json({ claim: returned });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
    return handleError(res, error);
  } finally {
    await session.endSession();
  }
});

module.exports = router;
