const express = require("express");
const mongoose = require("mongoose");
const Item = require("../models/Item");
const Claim = require("../models/Claim");
const authenticateToken = require("../middleware/auth");
const { uploadImage, deleteImage } = require("../services/cloudinary");
const { uploadImage: parseImageUpload } = require("../middleware/imageUpload");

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
const allowedFilters = new Set(["category", "location", "type", "status", "sort", "q"]);

function isValidObjectId(id) {
  return mongoose.isValidObjectId(id);
}

function respondWithError(res, error) {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === "CLOUDINARY_NOT_CONFIGURED") {
    return res.status(503).json({ message: "Image uploads are not configured" });
  }
  if (error.code === "CLOUDINARY_UPLOAD_FAILED" || error.code === "CLOUDINARY_DELETE_FAILED") {
    return res.status(502).json({ message: error.message });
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

router.post("/", parseImageUpload, async (req, res) => {
  const { itemName, description, category, reportType, campusLocation, incidentDate, imageUrl } = req.body || {};
  let uploadedImage;
  let reportSaved = false;
  try {
    if (req.body?.imagePublicId) {
      return res.status(400).json({ message: "Image public ID is managed by the server" });
    }
    if (req.file) {
      uploadedImage = await uploadImage(req.file.buffer, req.imageFormat);
    }
    const item = await Item.create({
      itemName,
      description,
      category,
      reportType,
      campusLocation,
      incidentDate,
      imageUrl: uploadedImage?.secureUrl || imageUrl,
      imagePublicId: uploadedImage?.publicId,
      reportedBy: req.user.id,
    });
    reportSaved = true;
    const populatedItem = await item.populate("reportedBy", "name");
    return res.status(201).json({ item: populatedItem });
  } catch (error) {
    if (uploadedImage && !reportSaved) {
      try {
        await deleteImage(uploadedImage.publicId);
      } catch {
        return res.status(500).json({ message: "Unable to save report or clean up its uploaded image" });
      }
    }
    return respondWithError(res, error);
  }
});

router.get("/mine", async (req, res) => {
  try {
    const items = await Item.find({ reportedBy: req.user.id, moderationStatus: { $ne: "Removed" } })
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

  const queryValues = ["category", "location", "type", "status", "sort", "q"];
  if (queryValues.some((key) => req.query[key] !== undefined && typeof req.query[key] !== "string")) {
    return res.status(400).json({ message: "Search and filter parameters must be single values" });
  }

  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.type) filter.reportType = req.query.type;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.location !== undefined && req.query.location.trim().length > 200) {
    return res.status(400).json({ message: "Location filter must be at most 200 characters" });
  }
  if (
    (filter.category && !Item.categories.includes(filter.category)) ||
    (filter.reportType && !["Lost", "Found"].includes(filter.reportType)) ||
    (filter.status && !["Open", "Resolved"].includes(filter.status)) ||
    (req.query.sort && !["newest", "oldest"].includes(req.query.sort))
  ) {
    return res.status(400).json({ message: "Invalid item filter or sort value" });
  }
  const location = req.query.location?.trim();
  if (location) {
    const escaped = location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.campusLocation = new RegExp(escaped, "i");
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
      ];
    }
  }

  try {
    const sortDirection = req.query.sort === "oldest" ? 1 : -1;
    filter.moderationStatus = { $ne: "Removed" };
    const items = await Item.find(filter)
      .populate("reportedBy", "name")
      .sort({ createdAt: sortDirection, _id: sortDirection });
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
    const item = await Item.findOne({ _id: req.params.id, moderationStatus: { $ne: "Removed" } }).populate("reportedBy", "name");
    if (!item) return res.status(404).json({ message: "Item report not found" });
    return res.status(200).json({ item });
  } catch (error) {
    return respondWithError(res, error);
  }
});

async function ensureReportOwner(req, res, next) {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid item report ID" });
  }
  try {
    const item = await Item.findOne({ _id: req.params.id, reportedBy: req.user.id }).select("+imagePublicId");
    if (!item) {
      const exists = await Item.exists({ _id: req.params.id });
      return exists
        ? res.status(403).json({ message: "You can only modify your own reports" })
        : res.status(404).json({ message: "Item report not found" });
    }
    req.itemReport = item;
    return next();
  } catch (error) {
    return respondWithError(res, error);
  }
}

router.patch("/:id", ensureReportOwner, parseImageUpload, async (req, res) => {
  const updates = getEditableBody(req.body || {});
  if (Object.prototype.hasOwnProperty.call(req.body || {}, "imagePublicId")) {
    return res.status(400).json({ message: "Image public ID is managed by the server" });
  }
  if (!Object.keys(updates).length && !req.file) {
    return res.status(400).json({ message: "At least one editable field is required" });
  }

  let uploadedImage;
  let reportSaved = false;
  try {
    if (req.file) {
      uploadedImage = await uploadImage(req.file.buffer, req.imageFormat);
      updates.imageUrl = uploadedImage.secureUrl;
      updates.imagePublicId = uploadedImage.publicId;
    }
    const item = await Item.findOneAndUpdate(
      { _id: req.params.id, reportedBy: req.user.id },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
    if (!item) {
      if (uploadedImage) await deleteImage(uploadedImage.publicId);
      return res.status(404).json({ message: "Item report not found" });
    }
    reportSaved = true;
    await item.populate("reportedBy", "name");
    if (uploadedImage && req.itemReport.imagePublicId) {
      try {
        await deleteImage(req.itemReport.imagePublicId);
      } catch {
        return res.status(502).json({ message: "Report updated, but its previous image could not be removed" });
      }
    } else if (updates.imageUrl && !req.file && req.itemReport.imagePublicId) {
      try {
        await deleteImage(req.itemReport.imagePublicId);
      } catch {
        return res.status(502).json({ message: "Report updated, but its previous image could not be removed" });
      }
      await Item.updateOne({ _id: req.params.id }, { $unset: { imagePublicId: 1 } });
    }
    return res.status(200).json({ item });
  } catch (error) {
    if (uploadedImage && !reportSaved) {
      try {
        await deleteImage(uploadedImage.publicId);
      } catch {
        return res.status(500).json({ message: "Unable to save report or clean up its uploaded image" });
      }
    }
    return respondWithError(res, error);
  }
});

router.delete("/:id/image", ensureReportOwner, async (req, res) => {
  try {
    if (req.itemReport.imagePublicId) {
      await deleteImage(req.itemReport.imagePublicId);
    }
    await Item.updateOne(
      { _id: req.itemReport._id, reportedBy: req.user.id },
      { $unset: { imageUrl: 1, imagePublicId: 1 } }
    );
    return res.status(200).json({ message: "Report image removed" });
  } catch (error) {
    return respondWithError(res, error);
  }
});

router.delete("/:id", async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid item report ID" });
  }
  try {
    const item = await Item.findOne({ _id: req.params.id, reportedBy: req.user.id }).select("+imagePublicId");
    if (!item) {
      const exists = await Item.exists({ _id: req.params.id });
      return exists
        ? res.status(403).json({ message: "You can only delete your own reports" })
        : res.status(404).json({ message: "Item report not found" });
    }
    if (item.imagePublicId) {
      await deleteImage(item.imagePublicId);
    }
    await item.deleteOne();
    await Claim.deleteMany({ item: item._id });
    return res.status(200).json({ message: "Item report deleted" });
  } catch (error) {
    return respondWithError(res, error);
  }
});

module.exports = router;
