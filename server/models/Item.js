const mongoose = require("mongoose");

const categories = [
  "Electronics",
  "Clothing",
  "Books",
  "Keys",
  "Cards/ID",
  "Bags",
  "Accessories",
  "Other",
];

const itemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: true,
      enum: categories,
    },
    reportType: {
      type: String,
      required: true,
      enum: ["Lost", "Found"],
    },
    campusLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    incidentDate: {
      type: Date,
      required: true,
      validate: {
        validator: (date) => date <= new Date(),
        message: "Incident date cannot be in the future",
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      validate: {
        validator: (value) => !value || /^https?:\/\/\S+$/i.test(value),
        message: "Image URL must be a valid HTTP(S) URL",
      },
    },
    imagePublicId: {
      type: String,
      trim: true,
      maxlength: 255,
      select: false,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["Open", "Resolved"],
      default: "Open",
      required: true,
    },
    moderationStatus: {
      type: String,
      enum: ["Active", "Removed"],
      default: "Active",
      required: true,
      index: true,
    },
    removedAt: {
      type: Date,
    },
    removedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    removalReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

itemSchema.index({ reportType: 1, category: 1, status: 1, incidentDate: -1 });
itemSchema.index({ itemName: "text", description: "text", campusLocation: "text" });

module.exports = mongoose.model("Item", itemSchema);
module.exports.categories = categories;
