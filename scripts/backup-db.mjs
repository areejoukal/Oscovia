// نسخة احتياطية آمنة لقاعدة SQLite باستخدام VACUUM INTO دون نسخ ملف قيد الكتابة.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const source = process.env.OSCOVIA_DB_PATH || join(process.cwd(), "data", "oscovia.db");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = process.env.OSCOVIA_BACKUP_PATH || join(process.cwd(), "backups", `oscovia-${stamp}.db`);
mkdirSync(dirname(target), { recursive: true });
const db = new DatabaseSync(source, { readOnly: true });
db.prepare("VACUUM INTO ?").run(target);
db.close();
console.log(target);
