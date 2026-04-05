CREATE UNIQUE INDEX IF NOT EXISTS `run_input_chunks_run_id_chunk_index_unique`
ON `run_input_chunks` (`run_id`, `chunk_index`);
