// تهيئة Schema Oscovia على MySQL 8 من ملف SQL المراجع.
// آمن للإعادة: كل الجداول تستخدم CREATE TABLE IF NOT EXISTS.
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";
import { mysqlScriptConfig } from "./mysql-config.mjs";

const config = mysqlScriptConfig();
const connection = await mysql.createConnection({
  ...config,
  charset: "utf8mb4",
  multipleStatements: true,
});
try {
  const schema = await readFile(new URL("./mysql-schema.sql", import.meta.url), "utf8");
  await connection.query(schema);
  const [[version]] = await connection.query("SELECT VERSION() AS version");
  console.log(`Oscovia MySQL schema ready on ${version.version} (database: ${config.database}).`);
} finally {
  await connection.end();
}
