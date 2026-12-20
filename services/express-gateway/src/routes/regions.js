const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

function closeRing(ring) {
  if (!Array.isArray(ring) || ring.length < 3) {
    throw new Error("Polygon ring must contain at least 3 coordinates");
  }
  const normalized = ring.map((pt) => {
    if (!Array.isArray(pt) || pt.length < 2) {
      throw new Error("Each coordinate must be a [lng, lat] pair");
    }
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      throw new Error("Coordinates must be finite numbers");
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error("Coordinates out of valid bounds (lat -90..90, lng -180..180)");
    }
    return [lng, lat];
  });

  const first = normalized[0];
  const last = normalized[normalized.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    normalized.push([first[0], first[1]]);
  }
  if (normalized.length < 4) {
    throw new Error("Closed polygon ring must contain at least 4 coordinates");
  }
  return normalized;
}

function normalizePolygonGeoJson(input) {
  const geo = typeof input === "string" ? JSON.parse(input) : input;
  if (!geo || typeof geo !== "object" || !geo.type || !geo.coordinates) {
    throw new Error("Coordinates must be a valid GeoJSON Polygon object");
  }
  if (geo.type !== "Polygon") {
    throw new Error(`Unsupported geometry type "${geo.type}". Expected "Polygon"`);
  }
  if (!Array.isArray(geo.coordinates) || geo.coordinates.length === 0) {
    throw new Error("Polygon coordinates must include at least one linear ring");
  }
  return {
    type: "Polygon",
    coordinates: geo.coordinates.map(closeRing),
  };
}

// List regions
router.get("/", async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, area, created_at,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry
       FROM regions WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("List regions error:", error);
    res.status(500).json({ error: "Failed to fetch regions" });
  }
});

// Get region by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, area, created_at,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry
       FROM regions WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Get region error:", error);
    res.status(500).json({ error: "Failed to fetch region" });
  }
});

// Create region
router.post("/", async (req, res) => {
  try {
    const { name, coordinates, area } = req.body;
    const trimmedName = typeof name === "string" ? name.trim() : "";
    if (!trimmedName || !coordinates) {
      return res.status(400).json({ error: "Name and coordinates are required" });
    }

    let normalizedGeo;
    try {
      normalizedGeo = normalizePolygonGeoJson(coordinates);
    } catch (validationErr) {
      return res.status(400).json({ error: validationErr.message });
    }

    const parsedArea =
      area !== undefined && area !== null && area !== "" && Number.isFinite(Number(area))
        ? Number(area)
        : null;
    const geoJsonStr = JSON.stringify(normalizedGeo);

    const result = await query(
      `WITH g AS (
         SELECT ST_SetSRID(ST_GeomFromGeoJSON($3), 4326) AS geom
       )
       INSERT INTO regions (user_id, name, coordinates, area)
       SELECT $1, $2, g.geom,
              COALESCE($4::numeric, ROUND((ST_Area(g.geom::geography) / 1000000.0)::numeric, 2))
       FROM g
       RETURNING id, name, area, created_at,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry`,
      [req.user.id, trimmedName, geoJsonStr, parsedArea]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Create region error:", error);
    res.status(500).json({
      error: error?.message ? `Failed to create region: ${error.message}` : "Failed to create region",
    });
  }
});

// Update region
router.put("/:id", async (req, res) => {
  try {
    const { name, coordinates, area } = req.body;
    let geoJsonStr = null;
    if (coordinates !== undefined && coordinates !== null) {
      try {
        geoJsonStr = JSON.stringify(normalizePolygonGeoJson(coordinates));
      } catch (validationErr) {
        return res.status(400).json({ error: validationErr.message });
      }
    }

    const parsedArea =
      area !== undefined && area !== null && area !== "" && Number.isFinite(Number(area))
        ? Number(area)
        : null;
    const trimmedName = typeof name === "string" ? name.trim() || null : null;

    const result = await query(
      `UPDATE regions
       SET name = COALESCE($1, name),
           coordinates = CASE WHEN $2::text IS NOT NULL THEN ST_SetSRID(ST_GeomFromGeoJSON($2::text), 4326) ELSE coordinates END,
           area = COALESCE($3::numeric, area),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND user_id = $5
       RETURNING id, name, area,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry`,
      [trimmedName, geoJsonStr, parsedArea, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Update region error:", error);
    res.status(500).json({
      error: error?.message ? `Failed to update region: ${error.message}` : "Failed to update region",
    });
  }
});

// Delete region
router.delete("/:id", async (req, res) => {
  try {
    const result = await query(
      "DELETE FROM regions WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }
    res.json({ message: "Region deleted" });
  } catch (error) {
    console.error("Delete region error:", error);
    res.status(500).json({ error: "Failed to delete region" });
  }
});

module.exports = router;
