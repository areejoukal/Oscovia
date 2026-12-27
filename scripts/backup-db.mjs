// نسخة احتياطية منطقية من MySQL باستخدام mysqldump.
// تمرر كلمة المرور عبر MYSQL_PWD لعملية mysqldump فقط، ولا تظهر في وسائط الأمر.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { mysqlScriptConfig } from "./mysql-config.mjs";

const config = mysqlScriptConfig();
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const destination = process.env.OSCOVIA_BACKUP_PATH
  || join(process.cwd(), "backups", `oscovia-mysql-${timestamp}.sql`);
await mkdir(dirname(destination), { recursive: true });

const args = [
  "--single-transaction",
  "--no-tablespaces",
  "--routines",
  "--triggers",
  "--events",
  "--set-gtid-purged=OFF",
  "--host", config.host,
  "--port", String(config.port),
  "--user", config.user,
  config.database,
];
const child = spawn("mysqldump", args, {
  env: { ...process.env, MYSQL_PWD: config.password },
  stdio: ["ignore", "pipe", "inherit"],
});
child.stdout.pipe(createWriteStream(destination, { flags: "wx" }));
const exitCode = await new Promise((resolve, reject) => {
  child.on("error", reject);
  child.on("close", resolve);
});
if (exitCode !== 0) throw new Error(`mysqldump failed with exit code ${exitCode}`);
console.log(`Oscovia MySQL backup written to ${destination}`);
