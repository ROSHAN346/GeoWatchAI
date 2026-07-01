const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

// List reports
router.get("/", async (req, res) => {
  try {
    const { region_id } = req.query;
    let sql = "SELECT rp.*, r.name as region_name FROM reports rp JOIN regions r ON rp.region_id = r.id WHERE r.user_id = $1";
    const params = [req.user.id];

    if (region_id) {
      params.push(region_id);
      sql += ` AND rp.region_id = $${params.length}`;
    }

    sql += " ORDER BY rp.generated_at DESC LIMIT 50";
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch reports" });
  }
});

// Get report by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await query(
      "SELECT rp.*, r.name as region_name FROM reports rp JOIN regions r ON rp.region_id = r.id WHERE rp.id = $1 AND r.user_id = $2",
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Report not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch report" });
  }
});

// Generate report
router.post("/generate", async (req, res) => {
  try {
    const { change_id } = req.body;
    if (!change_id) {
      return res.status(400).json({ error: "change_id is required" });
    }

    const changeResult = await query(
      "SELECT c.*, r.name as region_name FROM changes c JOIN regions r ON c.region_id = r.id WHERE c.id = $1 AND r.user_id = $2",
      [change_id, req.user.id]
    );

    if (changeResult.rows.length === 0) {
      return res.status(404).json({ error: "Change not found" });
    }

    const change = changeResult.rows[0];

    // Call report service
    const reportServiceUrl = process.env.REPORT_SERVICE_URL || "http://localhost:8005";
    const response = await fetch(`${reportServiceUrl}/report/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        change_id: change.id,
        region_name: change.region_name,
        vegetation_change: change.vegetation_change,
        water_change: change.water_change,
        urban_change: change.urban_change,
        severity: change.severity,
      }),
    });

    if (!response.ok) {
      throw new Error("Report service failed");
    }

    const reportData = await response.json();

    // Save report
    const result = await query(
      "INSERT INTO reports (region_id, change_id, title, summary, content, risk_level, recommendations) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [
        change.region_id,
        change.id,
        reportData.title,
        reportData.summary,
        reportData.content,
        change.severity,
        JSON.stringify(reportData.recommendations || []),
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Generate report error:", error);
    res.status(500).json({ error: "Failed to generate report" });
  }
});

module.exports = router;