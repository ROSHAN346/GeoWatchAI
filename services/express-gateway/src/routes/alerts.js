const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

// List alerts
router.get("/", async (req, res) => {
  try {
    const { severity, read } = req.query;
    let sql = "SELECT a.*, r.name as region_name FROM alerts a JOIN regions r ON a.region_id = r.id WHERE r.user_id = $1";
    const params = [req.user.id];

    if (severity) {
      params.push(severity);
      sql += ` AND a.severity = $${params.length}`;
    }
    if (read !== undefined) {
      params.push(read === "true");
      sql += ` AND a.read = $${params.length}`;
    }

    sql += " ORDER BY a.created_at DESC LIMIT 100";
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch alerts" });
  }
});

// Mark all alerts as read
router.put("/read-all", async (req, res) => {
  try {
    await query(
      "UPDATE alerts a SET read = true FROM regions r WHERE a.region_id = r.id AND r.user_id = $1 AND a.read = false",
      [req.user.id]
    );
    res.json({ message: "All alerts marked as read" });
  } catch (error) {
    res.status(500).json({ error: "Failed to update alerts" });
  }
});

// Mark alert as read
router.put("/:id/read", async (req, res) => {
  try {
    const result = await query(
      "UPDATE alerts a SET read = true FROM regions r WHERE a.region_id = r.id AND a.id = $1 AND r.user_id = $2 RETURNING a.id",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Alert not found" });
    }
    res.json({ message: "Alert marked as read" });
  } catch (error) {
    res.status(500).json({ error: "Failed to update alert" });
  }
});

// Delete alert
router.delete("/:id", async (req, res) => {
  try {
    const result = await query(
      "DELETE FROM alerts a USING regions r WHERE a.region_id = r.id AND a.id = $1 AND r.user_id = $2 RETURNING a.id",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Alert not found" });
    }
    res.json({ message: "Alert deleted" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete alert" });
  }
});

module.exports = router;