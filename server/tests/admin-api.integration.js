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
const adminRoutes = require("../routes/admin");

const marker = `campusfind-admin-test-${crypto.randomUUID()}`;
const secret = process.env.JWT_SECRET;
const results = [];
const userIds = [];
const itemIds = [];
const claimIds = [];
let server;

function assertTest(name, condition, details = "") { results.push({ name, passed: Boolean(condition), details }); }
function tokenFor(id) { return jwt.sign({ role: "user" }, secret, { subject: id.toString(), expiresIn: "10m", algorithm: "HS256" }); }
function adminTokenFor(id) { return jwt.sign({ role: "admin" }, secret, { subject: id.toString(), expiresIn: "10m", algorithm: "HS256" }); }

async function request(pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/admin${pathname}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function main() {
  if (!process.env.MONGODB_URI || !secret) throw new Error("Required backend environment configuration is unavailable");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
  const [admin, secondAdmin, regular] = await User.create([
    { name: `Admin ${marker}`, email: `${marker}.admin@example.com`, password, role: "admin" },
    { name: `Second Admin ${marker}`, email: `${marker}.second@example.com`, password, role: "admin" },
    { name: `Regular ${marker}`, email: `${marker}.regular@example.com`, password },
  ]);
  userIds.push(admin._id, secondAdmin._id, regular._id);
  const item = await Item.create({ itemName: `Admin report ${marker}`, description: `Temporary admin report ${marker}`, category: "Other", reportType: "Found", campusLocation: "Test hall", incidentDate: new Date(Date.now() - 86400000), reportedBy: regular._id });
  itemIds.push(item._id);
  const claim = await Claim.create({ item: item._id, claimant: admin._id, ownershipDescription: `Temporary admin claim ${marker}` });
  claimIds.push(claim._id);

  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  const adminToken = adminTokenFor(admin._id);
  const secondAdminToken = adminTokenFor(secondAdmin._id);
  const regularToken = tokenFor(regular._id);

  const unauthenticated = await request("/stats");
  assertTest("Reject unauthenticated admin access", unauthenticated.status === 401, `HTTP ${unauthenticated.status}`);
  const forbidden = await request("/stats", { token: regularToken });
  assertTest("Reject regular user admin access", forbidden.status === 403, `HTTP ${forbidden.status}`);

  const stats = await request("/stats", { token: adminToken });
  assertTest("Admin can view dashboard statistics", stats.status === 200 && stats.data.stats?.totalUsers >= 3 && stats.data.stats?.foundItems >= 1 && stats.data.stats?.pendingClaims >= 1, `HTTP ${stats.status}`);
  const users = await request("/users", { token: adminToken });
  assertTest("Admin can list users without passwords", users.status === 200 && users.data.data?.users?.some((user) => user._id === regular._id.toString()) && !Object.prototype.hasOwnProperty.call(users.data.data.users[0] || {}, "password"), `HTTP ${users.status}`);
  const items = await request("/items", { token: adminToken });
  assertTest("Admin can list reports", items.status === 200 && items.data.data?.items?.some((entry) => entry._id === item._id.toString()), `HTTP ${items.status}`);
  const claims = await request("/claims", { token: adminToken });
  assertTest("Admin can monitor claims", claims.status === 200 && claims.data.data?.claims?.some((entry) => entry._id === claim._id.toString()), `HTTP ${claims.status}`);

  const deactivated = await request(`/users/${regular._id}/deactivate`, { method: "PATCH", token: adminToken });
  assertTest("Admin can deactivate user", deactivated.status === 200 && deactivated.data.user?.isActive === false, `HTTP ${deactivated.status}`);
  const blockedInactive = await request("/stats", { token: regularToken });
  assertTest("Deactivated user cannot use protected admin API", blockedInactive.status === 401, `HTTP ${blockedInactive.status}`);
  const reactivated = await request(`/users/${regular._id}/reactivate`, { method: "PATCH", token: adminToken });
  assertTest("Admin can reactivate user", reactivated.status === 200 && reactivated.data.user?.isActive === true, `HTTP ${reactivated.status}`);
  const selfDeactivate = await request(`/users/${admin._id}/deactivate`, { method: "PATCH", token: adminToken });
  assertTest("Admin cannot deactivate self", selfDeactivate.status === 409, `HTTP ${selfDeactivate.status}`);
  const secondDeactivated = await request(`/users/${secondAdmin._id}/deactivate`, { method: "PATCH", token: adminToken });
  assertTest("Admin can deactivate another administrator", secondDeactivated.status === 200, `HTTP ${secondDeactivated.status}`);
  const inactiveAdmin = await request("/stats", { token: secondAdminToken });
  assertTest("Deactivated administrator loses access", inactiveAdmin.status === 401, `HTTP ${inactiveAdmin.status}`);

  const removed = await request(`/items/${item._id}`, { method: "DELETE", token: adminToken });
  assertTest("Admin can remove report", removed.status === 200, `HTTP ${removed.status}`);
  const retainedItem = await Item.findById(item._id);
  const retainedClaim = await Claim.findById(claim._id);
  assertTest("Admin removal preserves item status", retainedItem?.status === "Open" && retainedItem?.moderationStatus === "Removed", retainedItem?.status || "missing");
  assertTest("Admin removal preserves claim history", Boolean(retainedClaim), retainedClaim ? "retained" : "missing");
}

(async () => {
  try { await main(); }
  catch (error) { assertTest("Admin integration test execution", false, error.message === "Required backend environment configuration is unavailable" ? error.message : "Database or request failure; details withheld"); }
  finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState) {
      await Claim.deleteMany({ _id: { $in: claimIds } }).catch(() => {});
      await Notification.deleteMany({ recipient: { $in: userIds } }).catch(() => {});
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
