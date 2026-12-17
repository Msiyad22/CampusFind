const mongoose = require("mongoose");

const claimStatuses = ["Pending", "Approved", "Rejected", "Returned"];

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
      required: true,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    ownershipDescription: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: claimStatuses,
      default: "Pending",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

claimSchema.index({ item: 1, claimant: 1 }, { unique: true });
claimSchema.index({ item: 1 }, { unique: true, partialFilterExpression: { status: "Approved" } });
claimSchema.index({ claimant: 1, createdAt: -1 });

module.exports = mongoose.model("Claim", claimSchema);
module.exports.claimStatuses = claimStatuses;
