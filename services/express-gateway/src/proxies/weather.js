const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");

const router = express.Router();

const CHANGE_SERVICE_URL = process.env.CHANGE_SERVICE_URL || "http://localhost:8003";

// Express strips "/weather" at app level, so paths here are /{region_id}, /fetch, /{region_id}/current
// We need to prepend "/weather" back so the target service receives the correct path
router.use(
  "/",
  createProxyMiddleware({
    target: CHANGE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: { "^": "/weather" },
    proxyTimeout: 120000,
    timeout: 120000,
    onError: (err, req, res) => {
      console.error("Weather proxy error:", err.message);
      res.status(502).json({ error: "Weather service unavailable" });
    },
  })
);

module.exports = router;
