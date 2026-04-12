ALTER TABLE `runs` ADD `last_chunk_received_at` TEXT;
ALTER TABLE `runs` ADD `last_validated_chunk_index` INTEGER;
ALTER TABLE `runs` ADD `last_validated_tick` INTEGER;

CREATE TABLE `run_validation_checkpoints` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `run_id` TEXT NOT NULL REFERENCES `runs`(`id`),
  `chunk_index` INTEGER NOT NULL,
  `from_tick` INTEGER NOT NULL,
  `to_tick` INTEGER NOT NULL,
  `score` INTEGER NOT NULL,
  `end_reason` TEXT NOT NULL,
  `final_state_hash` TEXT NOT NULL,
  `world_snapshot_json` TEXT NOT NULL,
  `created_at` TEXT NOT NULL
);

CREATE UNIQUE INDEX `run_validation_checkpoints_run_chunk_unique`
  ON `run_validation_checkpoints` (`run_id`, `chunk_index`);

CREATE INDEX `run_validation_checkpoints_run_id_index`
  ON `run_validation_checkpoints` (`run_id`);
