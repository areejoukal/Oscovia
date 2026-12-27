-- Schema Oscovia على MySQL 8؛ يطابق MYSQL_SCHEMA_STATEMENTS في src/lib/server/db.ts.
-- InnoDB للمعاملات والمفاتيح الخارجية، وutf8mb4 للعربية والفرنسية.

CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) NOT NULL,
    email VARCHAR(254) NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    locale VARCHAR(8) NOT NULL DEFAULT 'ar',
    theme VARCHAR(8) NOT NULL DEFAULT 'light',
    email_verified_at VARCHAR(32) NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Jerusalem',
    plan VARCHAR(32) NOT NULL DEFAULT 'free',
    notification_email_enabled TINYINT(1) NOT NULL DEFAULT 1,
    notification_push_enabled TINYINT(1) NOT NULL DEFAULT 1,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_tokens (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    purpose VARCHAR(32) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    used_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_email_tokens_hash (token_hash),
    KEY idx_email_tokens_user_purpose (user_id, purpose, used_at, expires_at),
    KEY idx_email_tokens_expiry (expires_at),
    CONSTRAINT fk_email_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_email_tokens_purpose CHECK (purpose IN ('verify-email', 'reset-password'))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sessions_token_hash (token_hash),
    KEY idx_sessions_user_expiry (user_id, expires_at),
    KEY idx_sessions_expiry (expires_at),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS watchlist_items (
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (user_id, asset_id),
    KEY idx_watchlist_user_created (user_id, created_at),
    CONSTRAINT fk_watchlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alerts (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'price',
    operator VARCHAR(32) NOT NULL,
    threshold DOUBLE NOT NULL DEFAULT 0,
    horizon INT NOT NULL DEFAULT 5,
    active TINYINT(1) NOT NULL DEFAULT 1,
    last_evaluated_rate_date VARCHAR(10) NULL,
    last_condition_met TINYINT(1) NULL,
    last_triggered_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_alerts_user_active_created (user_id, active, created_at),
    KEY idx_alerts_pipeline (active, last_evaluated_rate_date, asset_id, id),
    CONSTRAINT fk_alerts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_alerts_type CHECK (type IN ('price', 'range', 'direction', 'risk')),
    CONSTRAINT chk_alerts_horizon CHECK (horizon IN (1, 5, 21))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS push_subscriptions (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    endpoint TEXT NOT NULL,
    endpoint_hash CHAR(64) NOT NULL,
    p256dh VARCHAR(255) NOT NULL,
    auth VARCHAR(255) NOT NULL,
    user_agent VARCHAR(512) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_push_endpoint_hash (endpoint_hash),
    KEY idx_push_user_created (user_id, created_at),
    CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alert_events (
    id CHAR(36) NOT NULL,
    alert_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    operator VARCHAR(32) NOT NULL,
    threshold DOUBLE NOT NULL,
    observed_value DOUBLE NOT NULL,
    rate_date VARCHAR(10) NOT NULL,
    delivery_status VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_alert_events_alert_date (alert_id, rate_date),
    KEY idx_alert_events_user_created (user_id, created_at),
    CONSTRAINT fk_alert_events_alert FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE,
    CONSTRAINT fk_alert_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS forecast_publications (
    id CHAR(36) NOT NULL,
    asset_id VARCHAR(64) NOT NULL,
    symbol VARCHAR(32) NOT NULL,
    horizon INT NOT NULL,
    issued_for_rate_date VARCHAR(10) NOT NULL,
    target_date VARCHAR(10) NOT NULL,
    latest_value DOUBLE NOT NULL,
    p10 DOUBLE NOT NULL,
    p50 DOUBLE NOT NULL,
    p90 DOUBLE NOT NULL,
    probability_up DOUBLE NOT NULL,
    direction VARCHAR(16) NOT NULL,
    confidence VARCHAR(16) NOT NULL,
    risk VARCHAR(16) NOT NULL,
    model VARCHAR(64) NOT NULL,
    source VARCHAR(255) NOT NULL,
    actual_value DOUBLE NULL,
    actual_date VARCHAR(10) NULL,
    inside_range TINYINT(1) NULL,
    p50_error_percent DOUBLE NULL,
    direction_correct TINYINT(1) NULL,
    evaluated_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_forecast_asset_horizon_date (asset_id, horizon, issued_for_rate_date),
    KEY idx_forecast_history (issued_for_rate_date, symbol, horizon),
    KEY idx_forecast_outcomes (evaluated_at, target_date),
    CONSTRAINT chk_forecast_horizon CHECK (horizon IN (1, 5, 21))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pipeline_runs (
    id CHAR(36) NOT NULL,
    status VARCHAR(32) NOT NULL,
    evaluated INT NOT NULL DEFAULT 0,
    triggered INT NOT NULL DEFAULT 0,
    delivered INT NOT NULL DEFAULT 0,
    publications_stored INT NOT NULL DEFAULT 0,
    outcomes_evaluated INT NOT NULL DEFAULT 0,
    message VARCHAR(500) NULL,
    started_at VARCHAR(32) NOT NULL,
    finished_at VARCHAR(32) NULL,
    PRIMARY KEY (id),
    KEY idx_pipeline_started (started_at),
    KEY idx_pipeline_status_started (status, started_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
    key_hash CHAR(64) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    reset_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (key_hash),
    KEY idx_rate_limits_reset (reset_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
