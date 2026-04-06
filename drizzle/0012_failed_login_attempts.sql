-- Migration 0012: tabela para rate limiting de tentativas de login falhas

CREATE TABLE failed_login_attempts (
  id           TEXT PRIMARY KEY,
  login_lower  TEXT NOT NULL,
  attempted_at TEXT NOT NULL
);

CREATE INDEX failed_login_attempts_login_lower_index ON failed_login_attempts (login_lower);
