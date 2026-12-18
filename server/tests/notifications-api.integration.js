const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Item = require("../models/Item");
const Claim = require("../models/Claim");
const Notification = require("../models/Notification");
const claimRoutes = require("../routes/claims");
const itemRoutes = require("../routes/items");
const notificationRoutes = require("../routes/notifications");
const { notifyReportRemoved } = require("../services/notifications");

const marker = `campusfind-notification-test-${crypto.randomUUID()}`;
const secret = process.env.JWT_SECRET;
const results = [];
const userIds = [];
const itemIds = [];
const claimIds = [];
let server;

function assertTest(name, condition, details = "") { results.push({ name, passed: Boolean(condition), details }); }
function tokenFor(id) { return jwt.sign({ role: "user" }, secret, { subject: id.toString(), expiresIn: "10m", algorithm: "HS256" }); }

async function request(base, pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${base}${pathname}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function main() {
  if (!process.env.MONGODB_URI || !secret) throw new Error("Required backend environment configuration is unavailable");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  await Notification.syncIndexes();
  const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
  const [reporter, claimant, outsider] = await User.create([
    { name: `Notification Reporter ${marker}`, email: `${marker}.reporter@example.com`, password },
    { name: `Notification Claimant ${marker}`, email: `${marker}.claimant@example.com`, password },
    { name: `Notification Outsider ${marker}`, email: `${marker}.outsider@example.com`, password },
  ]);
  userIds.push(reporter._id, claimant._id, outsider._id);
  const reporterToken = tokenFor(reporter._id);
  const claimantToken = tokenFor(claimant._id);
  const outsiderToken = tokenFor(outsider._id);
  const app = express();
  app.use(express.json());
  app.use("/api/items", itemRoutes);
  app.use("/api/claims", claimRoutes);
  app.use("/api/notifications", notificationRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  const createdItem = await request("items", "/", { method: "POST", token: reporterToken, body: { itemName: `Notification item ${marker}`, description: `Temporary notification item ${marker}`, category: "Other", reportType: "Found", campusLocation: "Test hall", incidentDate: new Date(Date.now() - 86400000).toISOString() } });
  const item = createdItem.data.item;
  if (item?._id) itemIds.push(item._id);
  assertTest("Create notification fixture through item API", createdItem.status === 201 && item?.itemName === `Notification item ${marker}`);
  const submitted = await request("claims", "/", { method: "POST", token: claimantToken, body: { itemId: item._id, ownershipDescription: `Ownership details ${marker}` } });
  const claimId = submitted.data.claim?._id;
  if (claimId) claimIds.push(claimId);
  const submittedNotification = await Notification.findOne({ recipient: reporter._id, type: "ClaimSubmitted", claim: claimId }).lean();
  assertTest("Claim submission creates reporter notification", submitted.status === 201 && Boolean(submittedNotification));
  assertTest("Claim submission notification includes item name", submittedNotification?.message === `Someone submitted a claim for ${item.itemName}.`);

  const reporterNotifications = await request("notifications", "/", { token: reporterToken });
  assertTest("User can list own notifications", reporterNotifications.status === 200 && reporterNotifications.data.notifications?.length === 1);
  const outsiderNotifications = await request("notifications", "/", { token: outsiderToken });
  assertTest("Users cannot see another user's notifications", outsiderNotifications.status === 200 && outsiderNotifications.data.notifications?.length === 0);
  const count = await request("notifications", "/unread-count", { token: reporterToken });
  assertTest("Unread count is scoped and accurate", count.status === 200 && count.data.count === 1);
  const marked = await request("notifications", `/${reporterNotifications.data.notifications[0]._id}/read`, { method: "PATCH", token: reporterToken });
  assertTest("User can mark own notification read", marked.status === 200 && marked.data.notification?.isRead === true);
  const forbiddenRead = await request("notifications", `/${reporterNotifications.data.notifications[0]._id}/read`, { method: "PATCH", token: outsiderToken });
  assertTest("User cannot mark another user's notification read", forbiddenRead.status === 404);

  const approved = await request("claims", `/${claimId}/approve`, { method: "PATCH", token: reporterToken });
  const approvedNotification = await Notification.findOne({ recipient: claimant._id, type: "ClaimApproved", claim: claimId }).lean();
  assertTest("Approval creates claimant notification", approved.status === 200 && Boolean(approvedNotification));
  assertTest("Approval notification includes item name", approvedNotification?.message === `Your claim for ${item.itemName} was approved.`);
  const returned = await request("claims", `/${claimId}/return`, { method: "PATCH", token: reporterToken });
  const returnedNotification = await Notification.findOne({ recipient: claimant._id, type: "ClaimReturned", claim: claimId }).lean();
  assertTest("Return creates claimant notification", returned.status === 200 && Boolean(returnedNotification));
  assertTest("Return notification includes item name", returnedNotification?.message === `${item.itemName} has been marked as returned.`);

  const secondItemResponse = await request("items", "/", { method: "POST", token: reporterToken, body: { itemName: `Rejected notification item ${marker}`, description: `Temporary rejected item ${marker}`, category: "Other", reportType: "Found", campusLocation: "Test hall", incidentDate: new Date(Date.now() - 86400000).toISOString() } });
  const secondItem = secondItemResponse.data.item;
  if (secondItem?._id) itemIds.push(secondItem._id);
  assertTest("Create rejection fixture through item API", secondItemResponse.status === 201 && secondItem?.itemName === `Rejected notification item ${marker}`);
  const rejectedClaim = await request("claims", "/", { method: "POST", token: claimantToken, body: { itemId: secondItem._id, ownershipDescription: `Other ownership details ${marker}` } });
  const rejectedId = rejectedClaim.data.claim?._id;
  if (rejectedId) claimIds.push(rejectedId);
  const rejected = await request("claims", `/${rejectedId}/reject`, { method: "PATCH", token: reporterToken });
  const rejectedNotification = await Notification.findOne({ recipient: claimant._id, type: "ClaimRejected", claim: rejectedId }).lean();
  assertTest("Rejection creates claimant notification", rejected.status === 200 && Boolean(rejectedNotification));
  assertTest("Rejection notification includes item name", rejectedNotification?.message === `Your claim for ${secondItem.itemName} was rejected.`);

  await notifyReportRemoved({ item });
  await notifyReportRemoved({ item });
  const removedNotification = await Notification.findOne({ recipient: reporter._id, type: "ReportRemoved", item: item._id }).lean();
  assertTest("Report removal notification is deduplicated", (await Notification.countDocuments({ recipient: reporter._id, type: "ReportRemoved", item: item._id })) === 1);
  assertTest("Report removal notification includes item name", removedNotification?.message === `Your report for ${item.itemName} was removed from public listings by an administrator.`);
  const markAll = await request("notifications", "/read-all", { method: "PATCH", token: claimantToken });
  assertTest("User can mark all notifications read", markAll.status === 200 && (await Notification.countDocuments({ recipient: claimant._id, isRead: false })) === 0);
}

(async () => {
  try { await main(); }
  catch (error) { assertTest("Notification integration test execution", false, error.message === "Required backend environment configuration is unavailable" ? error.message : "Database or request failure; details withheld"); }
  finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState) {
      await Notification.deleteMany({ recipient: { $in: userIds } }).catch(() => {});
      await Claim.deleteMany({ _id: { $in: claimIds } }).catch(() => {});
      await Item.deleteMany({ _id: { $in: itemIds } }).catch(() => {});
      await User.deleteMany({ _id: { $in: userIds } }).catch(() => {});
      await mongoose.disconnect().catch(() => {});
    }
    results.forEach((result) => console.log(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.details ? `: ${result.details}` : ""}`));
    const failed = results.filter((result) => !result.passed).length;
    console.log(`SUMMARY ${results.length - failed} passed, ${failed} failed`);
    if (failed) process.exitCode = 1;
  }
})();
