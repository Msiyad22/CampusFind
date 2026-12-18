const mongoose = require("mongoose");

const notificationTypes = [
  "ClaimSubmitted",
  "ClaimApproved",
  "ClaimRejected",
  "ClaimReturned",
  "ReportRemoved",
];

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: notificationTypes,
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item" },
    claim: { type: mongoose.Schema.Types.ObjectId, ref: "Claim" },
    isRead: { type: Boolean, default: false, required: true, index: true },
    readAt: { type: Date },
    dedupeKey: { type: String, required: true, unique: true, maxlength: 255 },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
module.exports.notificationTypes = notificationTypes;
