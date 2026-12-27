// فحص اتصال MySQL وعدد جداول Oscovia دون عرض بيانات مستخدمين أو أسرار.
import mysql from "mysql2/promise";
import { mysqlScriptConfig } from "./mysql-config.mjs";

const config = mysqlScriptConfig();
const connection = await mysql.createConnection({ ...config, charset: "utf8mb4" });
try {
  const [[version]] = await connection.query("SELECT VERSION() AS version");
  const [[tables]] = await connection.execute(
    "SELECT COUNT(*) AS total FROM information_schema.tables WHERE table_schema = ?",
    [config.database],
  );
  console.log(`MySQL ${version.version}; database ${config.database}; tables ${tables.total}.`);
} finally {
  await connection.end();
}
