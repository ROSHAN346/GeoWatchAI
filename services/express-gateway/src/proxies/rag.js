const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

const ragUrl = process.env.RAG_SERVICE_URL || "http://localhost:8004";

router.use(
  "/",
  authenticate,
  createProxyMiddleware({
    target: ragUrl,
    changeOrigin: true,
    onError: (err, req, res) => {
      console.error("RAG service error:", err.message);
      res.status(502).json({ error: "RAG service unavailable" });
    },
  })
);

module.exports = router;