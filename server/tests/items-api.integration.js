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
const { deleteImage } = require("../services/cloudinary");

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

async function requestImage(pathname, { method = "PATCH", token, filename = "test.png", type = "image/png", bytes, fields = {} } = {}) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
  form.append("image", new Blob([bytes], { type }), filename);
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/items${pathname}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(30000),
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
  const cloudinaryConfigured = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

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

  const companionReports = [
    {
      ...report,
      itemName: `CampusFind backpack ${testMarker}`,
      description: `A blue backpack ${testMarker}`,
      category: "Bags",
      reportType: "Found",
      campusLocation: "North Hall Annex",
    },
    {
      ...report,
      itemName: `CampusFind textbook ${testMarker}`,
      description: `A chemistry text ${testMarker}`,
      category: "Books",
      reportType: "Found",
      campusLocation: "South Library",
    },
  ];
  const companionIds = [];
  for (const companion of companionReports) {
    const response = await request("/", { method: "POST", token: ownerToken, body: companion });
    if (response.data.item?._id) companionIds.push(response.data.item._id);
  }
  assertTest("Create search/filter fixtures", companionIds.length === companionReports.length, `${companionIds.length} reports created`);
  const resolvedFixture = companionIds[1]
    ? await request(`/${companionIds[1]}`, { method: "PATCH", token: ownerToken, body: { status: "Resolved" } })
    : { status: 0 };
  assertTest("Prepare resolved filter fixture", resolvedFixture.status === 200, `HTTP ${resolvedFixture.status}`);
  const allFixtureIds = [itemId, ...companionIds];
  const fixtureItems = (data) => (data.items || []).filter((item) => allFixtureIds.includes(item._id));
  const matchingFixtures = (data) => allFixtureIds.every((id) => data.items?.some((item) => item._id === id));

  const nameSearch = await request(`/?q=${encodeURIComponent("WALLET")}`, { token: ownerToken });
  assertTest("Case-insensitive search matches item name", nameSearch.status === 200 && fixtureItems(nameSearch.data).length === 1 && nameSearch.data.items?.some((item) => item._id === itemId), `HTTP ${nameSearch.status}`);
  const descriptionSearch = await request(`/?q=${encodeURIComponent("TEMPORARY INTEGRATION")}`, { token: ownerToken });
  assertTest("Case-insensitive search matches description", descriptionSearch.status === 200 && fixtureItems(descriptionSearch.data).length === 1 && descriptionSearch.data.items?.some((item) => item._id === itemId), `HTTP ${descriptionSearch.status}`);
  const locationNotTextSearch = await request(`/?q=${encodeURIComponent("North Hall Annex")}`, { token: ownerToken });
  assertTest("Text search excludes location field", locationNotTextSearch.status === 200 && !locationNotTextSearch.data.items?.some((item) => companionIds.includes(item._id)), `HTTP ${locationNotTextSearch.status}`);

  const categoryFilter = await request("/?category=Electronics", { token: ownerToken });
  assertTest("Filter by category", categoryFilter.status === 200 && fixtureItems(categoryFilter.data).length === 1 && categoryFilter.data.items?.some((item) => item._id === itemId), `HTTP ${categoryFilter.status}`);
  const locationFilter = await request(`/?location=${encodeURIComponent("nOrTh hAlL")}`, { token: ownerToken });
  assertTest("Case-insensitive partial location filter", locationFilter.status === 200 && fixtureItems(locationFilter.data).length === 1 && locationFilter.data.items?.some((item) => item._id === companionIds[0]), `HTTP ${locationFilter.status}`);
  const typeFilter = await request("/?type=Lost", { token: ownerToken });
  assertTest("Filter by report type", typeFilter.status === 200 && fixtureItems(typeFilter.data).length === 1 && typeFilter.data.items?.some((item) => item._id === itemId), `HTTP ${typeFilter.status}`);
  const statusFilter = await request("/?status=Open", { token: ownerToken });
  const resolvedFilter = await request("/?status=Resolved", { token: ownerToken });
  assertTest("Filter by open status", statusFilter.status === 200 && fixtureItems(statusFilter.data).length === 2 && !statusFilter.data.items?.some((item) => item._id === companionIds[1]), `HTTP ${statusFilter.status}`);
  assertTest("Filter by resolved status", resolvedFilter.status === 200 && fixtureItems(resolvedFilter.data).length === 1 && resolvedFilter.data.items?.some((item) => item._id === companionIds[1]), `HTTP ${resolvedFilter.status}`);

  const filtered = await request(
    `/?${new URLSearchParams({ q: "wallet", category: "Electronics", location: "test library", type: "Lost", status: "Open", sort: "oldest" })}`,
    { token: ownerToken }
  );
  assertTest("Combine search and all filters", filtered.status === 200 && filtered.data.items?.length === 1 && filtered.data.items[0]._id === itemId, `HTTP ${filtered.status}`);
  const unfiltered = await request("/", { token: ownerToken });
  assertTest("Clear filters returns all fixtures", unfiltered.status === 200 && matchingFixtures(unfiltered.data), `HTTP ${unfiltered.status}`);

  const newest = await request("/?sort=newest", { token: ownerToken });
  const oldest = await request("/?sort=oldest", { token: ownerToken });
  assertTest("Sort reports newest first", newest.status === 200 && newest.data.items?.findIndex((item) => item._id === companionIds[1]) < newest.data.items?.findIndex((item) => item._id === itemId), `HTTP ${newest.status}`);
  assertTest("Sort reports oldest first", oldest.status === 200 && oldest.data.items?.findIndex((item) => item._id === itemId) < oldest.data.items?.findIndex((item) => item._id === companionIds[1]), `HTTP ${oldest.status}`);
  const invalidSort = await request("/?sort=recent", { token: ownerToken });
  assertTest("Reject invalid sort value", invalidSort.status === 400, `HTTP ${invalidSort.status}`);
  const invalidQueryShape = await request("/?type=Lost&type=Found", { token: ownerToken });
  assertTest("Reject repeated query parameter values", invalidQueryShape.status === 400, `HTTP ${invalidQueryShape.status}`);
  const longLocation = await request(`/?location=${"x".repeat(201)}`, { token: ownerToken });
  assertTest("Reject overlong location filter", longLocation.status === 400, `HTTP ${longLocation.status}`);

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

  const tinyPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
    "base64"
  );
  const badSignature = await requestImage(`/${itemId}`, {
    token: ownerToken,
    type: "image/png",
    bytes: Buffer.from("not actually a png"),
  });
  assertTest("Reject spoofed image content", badSignature.status === 415, `HTTP ${badSignature.status}`);

  const invalidMime = await requestImage(`/${itemId}`, {
    token: ownerToken,
    filename: "test.gif",
    type: "image/gif",
    bytes: tinyPng,
  });
  assertTest("Reject unsupported image MIME type", invalidMime.status === 415, `HTTP ${invalidMime.status}`);

  const tooLarge = await requestImage(`/${itemId}`, {
    token: ownerToken,
    bytes: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  assertTest("Reject images larger than 5 MB", tooLarge.status === 413, `HTTP ${tooLarge.status}`);

  const forbiddenImageUpdate = await requestImage(`/${itemId}`, {
    token: otherToken,
    bytes: tinyPng,
  });
  assertTest("Reject image changes by non-owner before upload", forbiddenImageUpdate.status === 403, `HTTP ${forbiddenImageUpdate.status}`);

  if (cloudinaryConfigured) {
    const firstUpload = await requestImage(`/${itemId}`, { token: ownerToken, bytes: tinyPng });
    const firstImage = firstUpload.data.item;
    assertTest(
      "Owner can upload image",
      firstUpload.status === 200 && /^https:\/\/res\.cloudinary\.com\//.test(firstImage?.imageUrl || ""),
      `HTTP ${firstUpload.status}`
    );
    const firstSaved = await Item.findById(itemId).select("+imagePublicId");
    const firstPublicId = firstSaved?.imagePublicId;
    assertTest("Persist uploaded image public ID", Boolean(firstPublicId), firstPublicId ? "stored" : "missing");

    const replacement = await requestImage(`/${itemId}`, { token: ownerToken, bytes: tinyPng });
    const replacementSaved = await Item.findById(itemId).select("+imagePublicId");
    assertTest(
      "Owner can replace image",
      replacement.status === 200 &&
        Boolean(replacementSaved?.imagePublicId) &&
        replacementSaved.imagePublicId !== firstPublicId,
      `HTTP ${replacement.status}`
    );

    const forbiddenImageDelete = await request(`/${itemId}/image`, { method: "DELETE", token: otherToken });
    assertTest("Reject image removal by non-owner", forbiddenImageDelete.status === 403, `HTTP ${forbiddenImageDelete.status}`);

    const removedImage = await request(`/${itemId}/image`, { method: "DELETE", token: ownerToken });
    const afterRemoval = await Item.findById(itemId).select("+imagePublicId");
    assertTest(
      "Owner can remove image",
      removedImage.status === 200 && !afterRemoval?.imageUrl && !afterRemoval?.imagePublicId,
      `HTTP ${removedImage.status}`
    );

    const uploadedReport = await requestImage("/", {
      method: "POST",
      token: ownerToken,
      bytes: tinyPng,
      fields: {
        itemName: `Test image upload ${testMarker}`,
        description: `Temporary integration data ${testMarker}`,
        category: "Electronics",
        reportType: "Found",
        campusLocation: "Test student center",
        incidentDate: new Date(Date.now() - 86400000).toISOString(),
      },
    });
    const uploadedReportId = uploadedReport.data.item?._id;
    assertTest(
      "Create report with image upload",
      uploadedReport.status === 201 && Boolean(uploadedReport.data.item?.imageUrl),
      `HTTP ${uploadedReport.status}`
    );
    if (uploadedReportId) {
      const deleteUploadedReport = await request(`/${uploadedReportId}`, { method: "DELETE", token: ownerToken });
      assertTest("Delete report and its uploaded image", deleteUploadedReport.status === 200, `HTTP ${deleteUploadedReport.status}`);
    }
  } else {
    const unconfiguredUpload = await requestImage(`/${itemId}`, { token: ownerToken, bytes: tinyPng });
    assertTest(
      "Reject upload without Cloudinary configuration",
      unconfiguredUpload.status === 503,
      `HTTP ${unconfiguredUpload.status}`
    );
    const unconfiguredCreate = await requestImage("/", {
      method: "POST",
      token: ownerToken,
      bytes: tinyPng,
      fields: {
        itemName: `Test image upload ${testMarker}`,
        description: `Temporary integration data ${testMarker}`,
        category: "Electronics",
        reportType: "Found",
        campusLocation: "Test student center",
        incidentDate: new Date(Date.now() - 86400000).toISOString(),
      },
    });
    assertTest("Reject image report creation without Cloudinary configuration", unconfiguredCreate.status === 503, `HTTP ${unconfiguredCreate.status}`);
  }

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
        const testItems = await Item.find({ description: `Temporary integration data ${testMarker}` }).select("+imagePublicId");
        let assetsClean = true;
        for (const item of testItems) {
          if (!item.imagePublicId) continue;
          try {
            await deleteImage(item.imagePublicId);
          } catch {
            assetsClean = false;
          }
        }
        const cleanup = await Item.deleteMany({ description: `Temporary integration data ${testMarker}` });
        if (cleanup.deletedCount > 0) {
          assertTest("Remove temporary test reports", true, `${cleanup.deletedCount} removed`);
        } else {
          assertTest("Remove temporary test reports", true, "No temporary report remained");
        }
        assertTest("Remove temporary Cloudinary assets", assetsClean, assetsClean ? "cleaned" : "cleanup failed; details withheld");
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
