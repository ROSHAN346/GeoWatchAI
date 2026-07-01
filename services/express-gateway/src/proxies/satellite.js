const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

const satelliteUrl = process.env.SATELLITE_SERVICE_URL || "http://localhost:8001";

router.use(
  "/",
  authenticate,
  createProxyMiddleware({
    target: satelliteUrl,
    changeOrigin: true,
    proxyTimeout: 600000,
    timeout: 600000,
    onError: (err, req, res) => {
      console.error("Satellite service error:", err.message);
      res.status(502).json({ error: "Satellite service unavailable" });
    },
  })
);

module.exports = router;