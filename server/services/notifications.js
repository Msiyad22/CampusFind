const Notification = require("../models/Notification");

async function createNotification({ recipient, type, title, message, item, claim, dedupeKey, session }) {
  const payload = { recipient, type, title, message, dedupeKey };
  if (item) payload.item = item;
  if (claim) payload.claim = claim;
  const query = Notification.findOneAndUpdate(
    { dedupeKey },
    { $setOnInsert: payload },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
  if (session) query.session(session);
  try {
    return await query;
  } catch (error) {
    if (error.code === 11000) {
      const existing = Notification.findOne({ dedupeKey });
      if (session) existing.session(session);
      return existing;
    }
    throw error;
  }
}

async function notifyClaimSubmitted({ claim, item }) {
  return createNotification({
    recipient: item.reportedBy,
    type: "ClaimSubmitted",
    title: "New claim received",
    message: `Someone submitted a claim for ${item.itemName}.`,
    item: item._id,
    claim: claim._id,
    dedupeKey: `claim-submitted:${claim._id}`,
  });
}

async function notifyClaimDecision({ claim, item, type }) {
  const labels = {
    ClaimApproved: ["Claim approved", `Your claim for ${item.itemName} was approved.`],
    ClaimRejected: ["Claim not approved", `Your claim for ${item.itemName} was rejected.`],
    ClaimReturned: ["Item marked returned", `${item.itemName} has been marked as returned.`],
  };
  const [title, message] = labels[type];
  return createNotification({
    recipient: claim.claimant,
    type,
    title,
    message,
    item: item._id,
    claim: claim._id,
    dedupeKey: `claim-${type.replace("Claim", "").toLowerCase()}:${claim._id}`,
  });
}

async function notifyReportRemoved({ item, adminId }) {
  return createNotification({
    recipient: item.reportedBy,
    type: "ReportRemoved",
    title: "Report removed",
    message: `Your report for ${item.itemName} was removed from public listings by an administrator.`,
    item: item._id,
    dedupeKey: `report-removed:${item._id}`,
    ...(adminId ? { actor: adminId } : {}),
  });
}

module.exports = { createNotification, notifyClaimSubmitted, notifyClaimDecision, notifyReportRemoved };
