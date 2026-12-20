const jwt = require("jsonwebtoken");
const { query } = require("../db");

let cachedGuestUser = null;

async function resolveGuestUser() {
  if (cachedGuestUser) return cachedGuestUser;
  const result = await query(
    "SELECT id, email, name, role FROM users ORDER BY id ASC LIMIT 1"
  );
  if (result.rows.length > 0) {
    cachedGuestUser = result.rows[0];
    return cachedGuestUser;
  }
  return null;
}

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      return next();
    } catch (error) {
      return res.status(401).json({ error: "Invalid token" });
    }
  }

  if (process.env.AUTH_DISABLED === "true") {
    try {
      const guest = await resolveGuestUser();
      if (!guest) {
        return res.status(500).json({
          error: "AUTH_DISABLED is true, but no user exists in the database",
        });
      }
      req.user = guest;
      return next();
    } catch (error) {
      console.error("Guest user resolution failed:", error);
      return res.status(500).json({ error: "Failed to resolve default user" });
    }
  }

  return res.status(401).json({ error: "No token provided" });
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
};

module.exports = { authenticate, authorize };
