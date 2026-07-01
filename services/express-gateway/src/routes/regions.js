const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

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
    res.status(500).json({ error: "Failed to fetch region" });
  }
});

// Create region
router.post("/", async (req, res) => {
  try {
    const { name, coordinates, area } = req.body;
    if (!name || !coordinates) {
      return res.status(400).json({ error: "Name and coordinates are required" });
    }

    const result = await query(
      `INSERT INTO regions (user_id, name, coordinates, area)
       VALUES ($1, $2, ST_GeomFromGeoJSON($3), $4)
       RETURNING id, name, area, created_at,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry`,
      [req.user.id, name, JSON.stringify(coordinates), area || 0]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Create region error:", error);
    res.status(500).json({ error: "Failed to create region" });
  }
});

// Update region
router.put("/:id", async (req, res) => {
  try {
    const { name, coordinates, area } = req.body;
    const result = await query(
      `UPDATE regions
       SET name = COALESCE($1, name),
           coordinates = CASE WHEN $2::text IS NOT NULL THEN ST_GeomFromGeoJSON($2::json) ELSE coordinates END,
           area = COALESCE($3, area)
       WHERE id = $4 AND user_id = $5
       RETURNING id, name, area,
        ST_Y(ST_Centroid(coordinates)) AS lat,
        ST_X(ST_Centroid(coordinates)) AS lng,
        ST_AsGeoJSON(coordinates)::json AS geometry`,
      [name, coordinates ? JSON.stringify(coordinates) : null, area, req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Region not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Failed to update region" });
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
    res.status(500).json({ error: "Failed to delete region" });
  }
});

module.exports = router;