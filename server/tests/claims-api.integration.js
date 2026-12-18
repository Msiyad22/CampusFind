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

const marker = `campusfind-claim-test-${crypto.randomUUID()}`;
const secret = process.env.JWT_SECRET;
const results = [];
const userIds = [];
const itemIds = [];
const claimIds = [];
let server;

function assertTest(name, condition, details = "") {
  results.push({ name, passed: Boolean(condition), details });
}

function tokenFor(id) {
  return jwt.sign({ role: "user" }, secret, { subject: id.toString(), expiresIn: "10m", algorithm: "HS256" });
}

async function request(pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/claims${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function main() {
  if (!process.env.MONGODB_URI || !secret) throw new Error("Required backend environment configuration is unavailable");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  await Claim.syncIndexes();

  const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
  const [reporter, claimant, other] = await User.create([
    { name: `Claim Test Reporter ${marker}`, email: `${marker}.reporter@example.com`, password },
    { name: `Claim Test Claimant ${marker}`, email: `${marker}.claimant@example.com`, password },
    { name: `Claim Test Other ${marker}`, email: `${marker}.other@example.com`, password },
  ]);
  userIds.push(reporter._id, claimant._id, other._id);
  const item = await Item.create({
    itemName: `Claim test item ${marker}`,
    description: `Temporary claim test item ${marker}`,
    category: "Electronics",
    reportType: "Found",
    campusLocation: "Test library",
    incidentDate: new Date(Date.now() - 86400000),
    reportedBy: reporter._id,
  });
  itemIds.push(item._id);

  const app = express();
  app.use(express.json());
  app.use("/api/claims", claimRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  const reporterToken = tokenFor(reporter._id);
  const claimantToken = tokenFor(claimant._id);
  const otherToken = tokenFor(other._id);

  const unauthenticated = await request("/", { method: "POST", body: { itemId: item._id, ownershipDescription: "A valid ownership description" } });
  assertTest("Reject unauthenticated claim", unauthenticated.status === 401, `HTTP ${unauthenticated.status}`);

  const ownItem = await Item.create({ ...item.toObject(), _id: undefined, itemName: `Own item ${marker}`, reportedBy: claimant._id });
  itemIds.push(ownItem._id);
  const ownClaim = await request("/", { method: "POST", token: claimantToken, body: { itemId: ownItem._id, ownershipDescription: "This is my own report" } });
  assertTest("Reject claim on own item", ownClaim.status === 403, `HTTP ${ownClaim.status}`);

  const invalid = await request("/", { method: "POST", token: claimantToken, body: { itemId: item._id, ownershipDescription: "short" } });
  assertTest("Reject invalid ownership details", invalid.status === 400, `HTTP ${invalid.status}`);

  const submitted = await request("/", { method: "POST", token: claimantToken, body: { itemId: item._id, ownershipDescription: `Distinctive details ${marker}` } });
  const claimId = submitted.data.claim?._id;
  if (claimId) claimIds.push(claimId);
  assertTest("Submit claim", submitted.status === 201 && submitted.data.claim?.status === "Pending", `HTTP ${submitted.status}`);

  const duplicate = await request("/", { method: "POST", token: claimantToken, body: { itemId: item._id, ownershipDescription: `Another description ${marker}` } });
  assertTest("Reject duplicate claim", duplicate.status === 409, `HTTP ${duplicate.status}`);

  const forbidden = await request(`/${claimId}/approve`, { method: "PATCH", token: otherToken });
  assertTest("Reject approval by non-reporter", forbidden.status === 403, `HTTP ${forbidden.status}`);

  const received = await request("/received", { token: reporterToken });
  assertTest("Reporter can view received claims", received.status === 200 && received.data.claims?.some((claim) => claim._id === claimId), `HTTP ${received.status}`);

  const approved = await request(`/${claimId}/approve`, { method: "PATCH", token: reporterToken });
  assertTest("Reporter can approve claim", approved.status === 200 && approved.data.claim?.status === "Approved", `HTTP ${approved.status}`);

  const secondClaim = await request("/", { method: "POST", token: otherToken, body: { itemId: item._id, ownershipDescription: `Second claimant details ${marker}` } });
  const secondClaimId = secondClaim.data.claim?._id;
  if (secondClaimId) claimIds.push(secondClaimId);
  assertTest("Allow another pending claim before return", secondClaim.status === 201, `HTTP ${secondClaim.status}`);
  const multipleApproved = await request(`/${secondClaimId}/approve`, { method: "PATCH", token: reporterToken });
  assertTest("Prevent multiple approved claims", multipleApproved.status === 409, `HTTP ${multipleApproved.status}`);

  const returned = await request(`/${claimId}/return`, { method: "PATCH", token: reporterToken });
  const savedItem = await Item.findById(item._id);
  assertTest("Reporter can mark approved claim returned", returned.status === 200 && returned.data.claim?.status === "Returned", `HTTP ${returned.status}`);
  assertTest("Return resolves item", savedItem?.status === "Resolved", savedItem?.status || "missing");

  const returnedAgain = await request(`/${claimId}/return`, { method: "PATCH", token: reporterToken });
  assertTest("Reject repeated return transition", returnedAgain.status === 409, `HTTP ${returnedAgain.status}`);
}

(async () => {
  try {
    await main();
  } catch (error) {
    assertTest("Claim integration test execution", false, error.message === "Required backend environment configuration is unavailable" ? error.message : "Database or request failure; details withheld");
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState) {
      await Claim.deleteMany({ _id: { $in: claimIds } }).catch(() => {});
      await Notification.deleteMany({ claim: { $in: claimIds } }).catch(() => {});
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
