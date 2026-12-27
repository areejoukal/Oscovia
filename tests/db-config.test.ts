// اختبارات إعداد MySQL وSchema دون فتح اتصال فعلي.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MYSQL_SCHEMA_STATEMENTS, mysqlConfigFromEnv } from "@/lib/server/db";

describe("MySQL configuration", () => {
  it("parses DATABASE_URL and bounded pool settings", () => {
    const config = mysqlConfigFromEnv({
      DATABASE_URL: "mysql://oscovia:secret@db.example.com:3307/oscovia_prod?ssl=true",
      MYSQL_CONNECTION_LIMIT: "30",
      MYSQL_QUEUE_LIMIT: "250",
      MYSQL_CONNECT_TIMEOUT_MS: "5000",
    });
    expect(config).toMatchObject({
      host: "db.example.com",
      port: 3307,
      user: "oscovia",
      database: "oscovia_prod",
      connectionLimit: 30,
      queueLimit: 250,
      connectTimeout: 5000,
      charset: "utf8mb4",
    });
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it("lets MYSQL_DATABASE override a provider system database in DATABASE_URL", () => {
    const config = mysqlConfigFromEnv({
      DATABASE_URL: "mysql://oscovia:secret@gateway.example.com:4000/sys",
      MYSQL_DATABASE: "test",
      MYSQL_SSL: "true",
    });
    expect(config).toMatchObject({
      host: "gateway.example.com",
      port: 4000,
      database: "test",
    });
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it("accepts DATABASE_URL pasted with its name and surrounding quotes", () => {
    const config = mysqlConfigFromEnv({
      DATABASE_URL: '  DATABASE_URL="mysql://oscovia:secret@gateway.example.com:4000/sys?ssl-mode=VERIFY_IDENTITY"  ',
      MYSQL_DATABASE: "test",
    });
    expect(config).toMatchObject({
      host: "gateway.example.com",
      port: 4000,
      database: "test",
    });
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it("uses separate variables and safe defaults", () => {
    const config = mysqlConfigFromEnv({
      MYSQL_HOST: "mysql.internal",
      MYSQL_USER: "app",
      MYSQL_PASSWORD: "secret",
      MYSQL_DATABASE: "oscovia",
      MYSQL_CONNECTION_LIMIT: "9999",
    });
    expect(config.connectionLimit).toBe(30);
    expect(config.queueLimit).toBe(1000);
    expect(config.waitForConnections).toBe(true);
    expect(config.multipleStatements).toBe(false);
    expect(config.allowPublicKeyRetrieval).toBe(false);
  });

  it("requires explicit database settings in production", () => {
    expect(() => mysqlConfigFromEnv({ NODE_ENV: "production" })).toThrow(/DATABASE_URL|MYSQL_HOST/);
  });

  it("keeps runtime schema and migration SQL aligned", () => {
    const migration = readFileSync(new URL("../scripts/mysql-schema.sql", import.meta.url), "utf8");
    for (const statement of MYSQL_SCHEMA_STATEMENTS) {
      const table = statement.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
      expect(table).toBeTruthy();
      expect(migration).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
      expect(statement).toContain("ENGINE=InnoDB");
      expect(statement).toContain("utf8mb4");
    }
    expect(migration).toContain("endpoint_hash");
    expect(migration).toContain("FOREIGN KEY");
  });
});
