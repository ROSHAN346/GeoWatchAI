const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

const SATELLITE_SERVICE_URL = process.env.SATELLITE_SERVICE_URL || "http://localhost:8001";

// Search available satellite images (real Copernicus API)
router.post("/search", async (req, res) => {
  try {
    const { region_id, start_date, end_date, max_cloud_cover = 20, max_results = 10 } = req.body;

    if (!region_id || !start_date || !end_date) {
      return res.status(400).json({ error: "region_id, start_date, and end_date are required" });
    }

    // Verify region belongs to user
    const regionResult = await query(
      "SELECT id, ST_Y(ST_Centroid(coordinates)) AS lat, ST_X(ST_Centroid(coordinates)) AS lng FROM regions WHERE id = $1 AND user_id = $2",
      [region_id, req.user.id]
    );
    if (regionResult.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }
    const region = regionResult.rows[0];

    const response = await fetch(`${SATELLITE_SERVICE_URL}/satellite/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lat: region.lat,
        lng: region.lng,
        start_date,
        end_date,
        max_cloud_cover,
        max_results,
      }),
    });

    if (!response.ok) {
      throw new Error(`Satellite service error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Satellite search error:", error);
    res.status(500).json({ error: "Failed to search satellite images" });
  }
});

// Fetch satellite data for a region (search + store in DB)
router.post("/fetch", async (req, res) => {
  try {
    const { region_id, start_date, end_date, max_cloud_cover = 20, max_results = 10 } = req.body;

    if (!region_id || !start_date || !end_date) {
      return res.status(400).json({ error: "region_id, start_date, and end_date are required" });
    }

    // Verify region belongs to user
    const regionResult = await query(
      "SELECT id FROM regions WHERE id = $1 AND user_id = $2",
      [region_id, req.user.id]
    );
    if (regionResult.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }

    const response = await fetch(`${SATELLITE_SERVICE_URL}/satellite/fetch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        region_id,
        start_date,
        end_date,
        max_cloud_cover,
        max_results,
      }),
    });

    if (!response.ok) {
      throw new Error(`Satellite service error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Satellite fetch error:", error);
    res.status(500).json({ error: "Failed to fetch satellite data" });
  }
});

// List satellite images for a region
router.get("/images/:region_id", async (req, res) => {
  try {
    // Verify region belongs to user
    const regionResult = await query(
      "SELECT id FROM regions WHERE id = $1 AND user_id = $2",
      [req.params.region_id, req.user.id]
    );
    if (regionResult.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }

    const response = await fetch(`${SATELLITE_SERVICE_URL}/satellite/list/${req.params.region_id}`);
    if (!response.ok) {
      throw new Error(`Satellite service error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Satellite list error:", error);
    res.status(500).json({ error: "Failed to list satellite images" });
  }
});

// Download a satellite image from Copernicus + upload to storage
// Uses http.request instead of fetch to avoid undici's 5-min headersTimeout
const http = require("http");
const https = require("https");

router.post("/download/:image_id", async (req, res) => {
  const imageId = req.params.image_id;
  const url = `${SATELLITE_SERVICE_URL}/satellite/download/${imageId}`;

  const proto = url.startsWith("https") ? https : http;

  try {
    const data = await new Promise((resolve, reject) => {
      const request = proto.request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        timeout: 900000,
      }, (response) => {
        let body = "";
        response.on("data", (chunk) => (body += chunk));
        response.on("end", () => {
          if (response.statusCode >= 200 && response.statusCode < 300) {
            resolve(JSON.parse(body));
          } else {
            try {
              const err = JSON.parse(body);
              reject(new Error(err.detail || `Satellite service error: ${response.statusCode}`));
            } catch {
              reject(new Error(`Satellite service error: ${response.statusCode}`));
            }
          }
        });
        response.on("error", reject);
      });

      request.on("timeout", () => {
        request.destroy();
        reject(new Error("Download request timed out after 15 minutes"));
      });
      request.on("error", reject);
      request.end();
    });

    res.json(data);
  } catch (error) {
    console.error("Satellite download error:", error.message);
    res.status(500).json({ error: "Failed to download satellite image" });
  }
});

// Get metadata for a satellite image
router.get("/metadata/:image_id", async (req, res) => {
  try {
    const response = await fetch(`${SATELLITE_SERVICE_URL}/satellite/metadata/${req.params.image_id}`);
    if (!response.ok) {
      throw new Error(`Satellite service error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Satellite metadata error:", error);
    res.status(500).json({ error: "Failed to get image metadata" });
  }
});

module.exports = router;