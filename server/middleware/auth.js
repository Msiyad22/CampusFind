const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authenticateToken(req, res, next) {
  const authorization = req.get("authorization");
  const [scheme, token] = authorization ? authorization.split(" ") : [];

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Authentication token required" });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ message: "Authentication is not configured" });
  }

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !["user", "admin"].includes(payload.role)
    ) {
      return res.status(401).json({ message: "Invalid authentication token" });
    }

    const user = await User.findById(payload.sub).select("role isActive");
    if (!user || user.isActive === false) {
      return res.status(401).json({ message: "User account is inactive or unavailable" });
    }
    req.user = { id: user._id.toString(), role: user.role };
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired authentication token" });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Administrator access required" });
  }
  return next();
}

module.exports = authenticateToken;
module.exports.requireAdmin = requireAdmin;
