const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({
  path: path.join(__dirname, "..", ".env"),
  quiet: true,
});

const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Item = require("../models/Item");
const itemRoutes = require("../routes/items");

const testMarker = `campusfind-item-test-${crypto.randomUUID()}`;
const secret = process.env.JWT_SECRET;
const results = [];
let server;
let dbConnected = false;
let ownerId;
const testUserIds = [];

function assertTest(name, condition, details = "") {
  results.push({ name, passed: Boolean(condition), details });
}

function createToken(id) {
  return jwt.sign({ role: "user" }, secret, {
    subject: id.toString(),
    expiresIn: "10m",
    algorithm: "HS256",
  });
}

async function request(pathname, { method = "GET", token, body } = {}) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/items${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function closeServer() {
  if (!server) return;
  await new Promise((resolve) => server.close(resolve));
  server = null;
}

async function main() {
  if (!process.env.MONGODB_URI || !secret) {
    throw new Error("Required backend environment configuration is unavailable");
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  dbConnected = true;

  const owner = await User.create({
    name: "CampusFind Integration Test Owner",
    email: `${testMarker}.owner@example.com`,
    password: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
  });
  ownerId = owner._id;
  testUserIds.push(owner._id);
  const otherOwner = await User.create({
    name: "CampusFind Integration Test Other Owner",
    email: `${testMarker}.other@example.com`,
    password: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
  });
  testUserIds.push(otherOwner._id);

  const app = express();
  app.use(express.json());
  app.use("/api/items", itemRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const ownerToken = createToken(owner._id);
  const otherToken = createToken(otherOwner._id);
  const report = {
    itemName: `Test wallet ${testMarker}`,
    description: `Temporary integration data ${testMarker}`,
    category: "Electronics",
    reportType: "Lost",
    campusLocation: "Test library",
    incidentDate: new Date(Date.now() - 86400000).toISOString(),
    imageUrl: "https://example.com/test-item.jpg",
  };

  const noToken = await request("/", { method: "POST", body: report });
  assertTest("Reject unauthenticated create", noToken.status === 401, `HTTP ${noToken.status}`);

  const invalid = await request("/", {
    method: "POST",
    token: ownerToken,
    body: { ...report, category: "Invalid category" },
  });
  assertTest("Reject invalid report input", invalid.status === 400, `HTTP ${invalid.status}`);

  const created = await request("/", { method: "POST", token: ownerToken, body: report });
  const itemId = created.data.item?._id;
  assertTest(
    "Create authenticated report",
    created.status === 201 && created.data.item?.reportedBy?._id === ownerId.toString(),
    `HTTP ${created.status}`
  );
  if (!itemId) throw new Error("Report creation failed; cannot continue integration tests");

  const fetched = await request(`/${itemId}`, { token: ownerToken });
  assertTest("View single report", fetched.status === 200 && fetched.data.item?._id === itemId, `HTTP ${fetched.status}`);

  const list = await request("/", { token: ownerToken });
  assertTest("List reports", list.status === 200 && list.data.items?.some((item) => item._id === itemId), `HTTP ${list.status}`);

  const mine = await request("/mine", { token: ownerToken });
  assertTest("List own reports", mine.status === 200 && mine.data.items?.some((item) => item._id === itemId), `HTTP ${mine.status}`);

  const search = await request(`/?q=${encodeURIComponent(testMarker)}`, { token: ownerToken });
  assertTest("Search reports", search.status === 200 && search.data.items?.some((item) => item._id === itemId), `HTTP ${search.status}`);

  const filtered = await request("/?category=Electronics&type=Lost&status=Open", { token: ownerToken });
  assertTest("Filter by category, type and status", filtered.status === 200 && filtered.data.items?.some((item) => item._id === itemId), `HTTP ${filtered.status}`);

  const updated = await request(`/${itemId}`, {
    method: "PATCH",
    token: ownerToken,
    body: { status: "Resolved", itemName: `Updated ${report.itemName}` },
  });
  assertTest("Owner can update report", updated.status === 200 && updated.data.item?.status === "Resolved", `HTTP ${updated.status}`);

  const forbiddenUpdate = await request(`/${itemId}`, {
    method: "PATCH",
    token: otherToken,
    body: { status: "Open" },
  });
  assertTest("Other user cannot update report", forbiddenUpdate.status === 403, `HTTP ${forbiddenUpdate.status}`);

  const forbiddenDelete = await request(`/${itemId}`, { method: "DELETE", token: otherToken });
  assertTest("Other user cannot delete report", forbiddenDelete.status === 403, `HTTP ${forbiddenDelete.status}`);

  const deleted = await request(`/${itemId}`, { method: "DELETE", token: ownerToken });
  assertTest("Owner can delete report", deleted.status === 200, `HTTP ${deleted.status}`);

  const missing = await request(`/${itemId}`, { token: ownerToken });
  assertTest("Deleted report is no longer available", missing.status === 404, `HTTP ${missing.status}`);
}

(async () => {
  try {
    await main();
  } catch (error) {
    assertTest("Integration test execution", false, error.message === "Required backend environment configuration is unavailable"
      ? error.message
      : "Database or request failure; sensitive details withheld");
  } finally {
    if (dbConnected) {
      try {
        const cleanup = await Item.deleteMany({ description: `Temporary integration data ${testMarker}` });
        if (cleanup.deletedCount > 0) {
          assertTest("Remove temporary test reports", true, `${cleanup.deletedCount} removed`);
        } else {
          assertTest("Remove temporary test reports", true, "No temporary report remained");
        }
      } catch {
        assertTest("Remove temporary test reports", false, "Cleanup failed; details withheld");
      }
      if (testUserIds.length) {
        try {
          const usersCleanup = await User.deleteMany({ _id: { $in: testUserIds } });
          assertTest(
            "Remove temporary test users",
            usersCleanup.deletedCount === testUserIds.length,
            `${usersCleanup.deletedCount} removed`
          );
        } catch {
          assertTest("Remove temporary test users", false, "Cleanup failed; details withheld");
        }
      }
    }

    await closeServer();
    if (mongoose.connection.readyState) {
      try { await mongoose.disconnect(); } catch {}
    }

    for (const result of results) {
      console.log(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.details ? `: ${result.details}` : ""}`);
    }
    const passed = results.filter(({ passed: success }) => success).length;
    const failed = results.length - passed;
    console.log(`SUMMARY ${passed} passed, ${failed} failed`);
    if (failed) process.exitCode = 1;
  }
})();
