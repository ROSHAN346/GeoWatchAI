const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");

const router = express.Router();

const CHANGE_SERVICE_URL = process.env.CHANGE_SERVICE_URL || "http://localhost:8003";

// Express strips "/change" at app level, so paths here are /detect, /history, /statistics
// We need to prepend "/change" back so the target service receives the correct path
router.use(
  "/",
  createProxyMiddleware({
    target: CHANGE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: { "^": "/change" },
    proxyTimeout: 300000,
    timeout: 300000,
    onError: (err, req, res) => {
      console.error("Change detection proxy error:", err.message);
      res.status(502).json({ error: "Change detection service unavailable" });
    },
  })
);

module.exports = router;
