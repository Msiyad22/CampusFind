const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordSaltRounds = 12;
const tokenLifetime = "1h";

function createToken(user) {
  return jwt.sign(
    { role: user.role },
    process.env.JWT_SECRET,
    { subject: user._id.toString(), expiresIn: tokenLifetime, algorithm: "HS256" }
  );
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

function validEmail(value) {
  return (
    typeof value === "string" &&
    value.trim().length <= 254 &&
    emailPattern.test(value.trim())
  );
}

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!normalizedName || normalizedName.length > 100) {
    return res.status(400).json({ message: "Name is required and must be at most 100 characters" });
  }
  if (!validEmail(email)) {
    return res.status(400).json({ message: "A valid email address is required" });
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Password must be at least 8 characters and at most 72 bytes" });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Authentication is not configured" });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, passwordSaltRounds);
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
    });

    return res.status(201).json({
      user: publicUser(user),
      token: createToken(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    return res.status(500).json({ message: "Unable to register user" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};

  if (!validEmail(email) || typeof password !== "string" || !password) {
    return res.status(400).json({ message: "A valid email address and password are required" });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Authentication is not configured" });
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    if (!user || user.isActive === false || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    return res.status(200).json({
      user: publicUser(user),
      token: createToken(user),
    });
  } catch {
    return res.status(500).json({ message: "Unable to log in" });
  }
});

router.get("/me", authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ user: publicUser(user) });
  } catch {
    return res.status(500).json({ message: "Unable to retrieve user" });
  }
});

module.exports = router;
