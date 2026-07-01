require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth");
const regionRoutes = require("./routes/regions");
const changeRoutes = require("./routes/changes");
const reportRoutes = require("./routes/reports");
const alertRoutes = require("./routes/alerts");
const statsRoutes = require("./routes/stats");
const satelliteRoutes = require("./routes/satellite");
const satelliteProxy = require("./proxies/satellite");
const processingProxy = require("./proxies/processing");
const ragProxy = require("./proxies/rag");
const weatherProxy = require("./proxies/weather");
const changeProxy = require("./proxies/change");

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:3000", credentials: true }));
app.use(morgan("combined"));

// Service proxies BEFORE body parsing (body must be forwarded raw)
app.use("/satellite", satelliteProxy);
app.use("/process", processingProxy);
app.use("/rag", ragProxy);
app.use("/weather", weatherProxy);
app.use("/change", changeProxy);

// Body parsing for non-proxy routes
app.use(express.json({ limit: "10mb" }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 100,
  message: { error: "Too many requests" },
});
app.use("/api/", limiter);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "healthy", service: "express-gateway", timestamp: new Date().toISOString() });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/regions", regionRoutes);
app.use("/api/changes", changeRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/satellite", satelliteRoutes);

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Express Gateway running on port ${PORT}`);
});

module.exports = app;
