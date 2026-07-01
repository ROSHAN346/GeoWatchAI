const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

// List changes
router.get("/", async (req, res) => {
  try {
    const { region_id, severity } = req.query;
    let sql = "SELECT c.*, r.name as region_name FROM changes c JOIN regions r ON c.region_id = r.id WHERE r.user_id = $1";
    const params = [req.user.id];

    if (region_id) {
      params.push(region_id);
      sql += ` AND c.region_id = $${params.length}`;
    }
    if (severity) {
      params.push(severity);
      sql += ` AND c.severity = $${params.length}`;
    }

    sql += " ORDER BY c.detected_at DESC LIMIT 100";
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch changes" });
  }
});

// Get change by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await query(
      "SELECT c.*, r.name as region_name FROM changes c JOIN regions r ON c.region_id = r.id WHERE c.id = $1 AND r.user_id = $2",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Change not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch change" });
  }
});

module.exports = router;