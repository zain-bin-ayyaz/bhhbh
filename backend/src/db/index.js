// Database connection (PostgreSQL connection pool)
const { Pool, types } = require('pg');

// Return DATE columns as plain 'YYYY-MM-DD' text (no timezone surprises)
types.setTypeParser(1082, (v) => v);
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgres://fyp:fyp123@localhost:5432/fypconnect',
});

const query = (text, params) => pool.query(text, params);

// Run a function inside a transaction (all-or-nothing)
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Wait for Postgres to be ready (Docker starts it at the same time as us)
async function waitForDb(retries = 20) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`Waiting for database... (${i}/${retries})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Could not connect to the database');
}

async function createTables() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

module.exports = { pool, query, withTransaction, waitForDb, createTables };
