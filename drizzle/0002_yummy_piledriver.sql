-- Migration mantida apenas para preservar o histórico.
-- Em banco limpo, a 0001 já deixa players/runs/email_verification_tokens/run_input_chunks
-- no formato esperado, então a reconstrução desta migration é redundante.
SELECT 1;
