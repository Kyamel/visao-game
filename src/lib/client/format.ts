/**
 * format.ts — shared presentation utilities for Brazilian Portuguese locale.
 */

/** Formats a score integer with pt-BR thousands separators (e.g. 12345 → "12.345"). */
export function formatScore(score: number): string {
	return score.toLocaleString('pt-BR');
}

/** Formats an ISO 8601 date string as DD/MM/AA (e.g. "2026-04-04" → "04/04/26"). */
export function formatDate(iso: string): string {
	return new Date(iso).toLocaleDateString('pt-BR', {
		day: '2-digit',
		month: '2-digit',
		year: '2-digit'
	});
}
