-- Migration 0003: add state_snapshots_json to runs
ALTER TABLE runs ADD COLUMN state_snapshots_json TEXT;
