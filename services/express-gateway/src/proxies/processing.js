const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

const processingUrl = process.env.PROCESSING_SERVICE_URL || "http://localhost:8002";

// Tile images are public (no auth needed for static assets)
// Express strips "/process" at app level and "/tiles" at router level,
// so pathRewrite must re-add the "/tiles" prefix for the backend mount.
router.use(
  "/tiles",
  createProxyMiddleware({
    target: processingUrl,
    changeOrigin: true,
    pathRewrite: { "^": "/tiles" },
    proxyTimeout: 600000,
    timeout: 600000,
    onError: (err, req, res) => {
      console.error("Processing service tile error:", err.message);
      res.status(502).json({ error: "Processing service unavailable" });
    },
  })
);

// All other /process routes require authentication
router.use(
  "/",
  authenticate,
  createProxyMiddleware({
    target: processingUrl,
    changeOrigin: true,
    pathRewrite: { "^/process": "" },
    proxyTimeout: 600000,
    timeout: 600000,
    onError: (err, req, res) => {
      console.error("Processing service error:", err.message);
      res.status(502).json({ error: "Processing service unavailable" });
    },
  })
);

module.exports = router;
