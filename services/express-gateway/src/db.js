const { Pool } = require("pg");
const dns = require("dns");

// Force IPv4-first DNS resolution for Neon compatibility
dns.setDefaultResultOrder("ipv4first");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

const query = async (text, params) => {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  console.log("Executed query", { text: text.substring(0, 50), duration, rows: res.rowCount });
  return res;
};

const getClient = async () => {
  const client = await pool.connect();
  return client;
};

module.exports = { query, getClient };
