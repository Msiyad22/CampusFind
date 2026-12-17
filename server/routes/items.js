const express = require("express");
const mongoose = require("mongoose");
const Item = require("../models/Item");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
const editableFields = [
  "itemName",
  "description",
  "category",
  "reportType",
  "campusLocation",
  "incidentDate",
  "imageUrl",
  "status",
];
const allowedFilters = new Set(["category", "type", "status", "q"]);

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

function respondWithError(res, error) {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: "Unable to process item report" });
}

function getEditableBody(body) {
  const updates = {};
  for (const field of editableFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) updates[field] = body[field];
  }
  return updates;
}

router.use(authenticateToken);

router.post("/", async (req, res) => {
  const { itemName, description, category, reportType, campusLocation, incidentDate, imageUrl } = req.body || {};
  try {
    const item = await Item.create({
      itemName,
      description,
      category,
      reportType,
      campusLocation,
      incidentDate,
      imageUrl,
      reportedBy: req.user.id,
    });
    const populatedItem = await item.populate("reportedBy", "name");
    return res.status(201).json({ item: populatedItem });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.get("/mine", async (req, res) => {
  try {
    const items = await Item.find({ reportedBy: req.user.id })
      .populate("reportedBy", "name")
      .sort({ createdAt: -1 });
    return res.status(200).json({ items });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.get("/", async (req, res) => {
  const unknownFilters = Object.keys(req.query).filter((key) => !allowedFilters.has(key));
  if (unknownFilters.length) {
    return res.status(400).json({ message: `Unsupported filter: ${unknownFilters[0]}` });
  }

  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.type) filter.reportType = req.query.type;
  if (req.query.status) filter.status = req.query.status;
  if (
    (filter.category && !Item.categories.includes(filter.category)) ||
    (filter.reportType && !["Lost", "Found"].includes(filter.reportType)) ||
    (filter.status && !["Open", "Resolved"].includes(filter.status))
  ) {
    return res.status(400).json({ message: "Invalid item filter value" });
  }
  if (req.query.q !== undefined) {
    if (typeof req.query.q !== "string" || req.query.q.trim().length > 100) {
      return res.status(400).json({ message: "Search term must be at most 100 characters" });
    }
    const search = req.query.q.trim();
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(escaped, "i");
      filter.$or = [
        { itemName: pattern },
        { description: pattern },
        { campusLocation: pattern },
      ];
    }
  }

  try {
    const items = await Item.find(filter)
      .populate("reportedBy", "name")
      .sort({ incidentDate: -1, createdAt: -1 });
    return res.status(200).json({ items });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.get("/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid item report ID" });
  }
  try {
    const item = await Item.findById(req.params.id).populate("reportedBy", "name");
    if (!item) return res.status(404).json({ message: "Item report not found" });
    return res.status(200).json({ item });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.patch("/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid item report ID" });
  }
  const updates = getEditableBody(req.body || {});
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: "At least one editable field is required" });
  }

  try {
    const item = await Item.findOneAndUpdate(
      { _id: req.params.id, reportedBy: req.user.id },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    ).populate("reportedBy", "name");
    if (!item) {
      const exists = await Item.exists({ _id: req.params.id });
      return exists
        ? res.status(403).json({ message: "You can only update your own reports" })
        : res.status(404).json({ message: "Item report not found" });
    }
    return res.status(200).json({ item });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid item report ID" });
  }
  try {
    const item = await Item.findOneAndDelete({ _id: req.params.id, reportedBy: req.user.id });
    if (!item) {
      const exists = await Item.exists({ _id: req.params.id });
      return exists
        ? res.status(403).json({ message: "You can only delete your own reports" })
        : res.status(404).json({ message: "Item report not found" });
    }
    return res.status(200).json({ message: "Item report deleted" });
  } catch (error) {
    return respondWithError(res, error);
  }
});

module.exports = router;
