-- Migration 0004: adiciona final_state_hash e updated_at
--
-- final_state_hash: hash do estado final da engine, usado para auditoria anti-cheat.
--   A prova canônica da partida é: seed + engine_version + config_json + inputs.
--   O hash é derivado dessa simulação e persiste o fingerprint do resultado oficial.
--
-- updated_at em players: rastreia última modificação do perfil.

ALTER TABLE runs ADD COLUMN final_state_hash TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN updated_at TEXT;
