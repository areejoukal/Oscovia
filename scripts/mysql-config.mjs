// قراءة إعدادات MySQL للسكربتات المحلية دون طباعة كلمات المرور أو تضمين أسرار.
export function mysqlScriptConfig(env = process.env) {
  if (env.DATABASE_URL) {
    const url = new URL(env.DATABASE_URL);
    if (url.protocol !== "mysql:") throw new Error("DATABASE_URL must use mysql://");
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 3306,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, "")),
      allowPublicKeyRetrieval: env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
      ssl: ["1", "true", "yes", "required"].includes((url.searchParams.get("ssl") ?? "").toLowerCase())
        || env.MYSQL_SSL === "true"
        ? { rejectUnauthorized: env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" }
        : undefined,
    };
  }
  return {
    host: env.MYSQL_HOST ?? "127.0.0.1",
    port: Number(env.MYSQL_PORT ?? 3306),
    user: env.MYSQL_USER ?? "oscovia",
    password: env.MYSQL_PASSWORD ?? "",
    database: env.MYSQL_DATABASE ?? "oscovia",
    allowPublicKeyRetrieval: env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
    ssl: env.MYSQL_SSL === "true"
      ? { rejectUnauthorized: env.MYSQL_SSL_REJECT_UNAUTHORIZED !== "false" }
      : undefined,
  };
}
