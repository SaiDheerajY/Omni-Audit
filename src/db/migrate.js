const fs = require("fs/promises");
const path = require("path");
const pool = require("./pool");
const { rootDir, validateServerEnv } = require("../config/env");

async function runMigrations() {
  validateServerEnv();

  const migrationPath = path.join(rootDir, "migrations", "001_init.sql");
  const sql = await fs.readFile(migrationPath, "utf8");

  await pool.query(sql);
  console.log("Database migration completed.");
}

runMigrations()
  .catch((error) => {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
