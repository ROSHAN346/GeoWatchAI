const express = require("express");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);

// Get dashboard stats
router.get("/", async (req, res) => {
  try {
    const regionsResult = await query("SELECT COUNT(*) as count FROM regions WHERE user_id = $1", [req.user.id]);
    const changesResult = await query(
      "SELECT COUNT(*) as count FROM changes c JOIN regions r ON c.region_id = r.id WHERE r.user_id = $1",
      [req.user.id]
    );
    const alertsResult = await query(
      "SELECT COUNT(*) as count FROM alerts a JOIN regions r ON a.region_id = r.id WHERE r.user_id = $1 AND a.read = false",
      [req.user.id]
    );
    const reportsResult = await query(
      "SELECT COUNT(*) as count FROM reports rp JOIN regions r ON rp.region_id = r.id WHERE r.user_id = $1",
      [req.user.id]
    );

    // Recent changes by type
    const changesByType = await query(
      `SELECT 
        SUM(vegetation_change) as vegetation,
        SUM(water_change) as water,
        SUM(urban_change) as urban
       FROM changes c JOIN regions r ON c.region_id = r.id WHERE r.user_id = $1`,
      [req.user.id]
    );

    // Monthly changes trend
    const monthlyTrend = await query(
      `SELECT 
        DATE_TRUNC('month', detected_at) as month,
        COUNT(*) as changes
       FROM changes c JOIN regions r ON c.region_id = r.id
       WHERE r.user_id = $1
       GROUP BY DATE_TRUNC('month', detected_at)
       ORDER BY month DESC LIMIT 12`,
      [req.user.id]
    );

    res.json({
      totalRegions: parseInt(regionsResult.rows[0].count),
      totalChanges: parseInt(changesResult.rows[0].count),
      activeAlerts: parseInt(alertsResult.rows[0].count),
      totalReports: parseInt(reportsResult.rows[0].count),
      changesByType: changesByType.rows[0],
      monthlyTrend: monthlyTrend.rows,
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

module.exports = router;