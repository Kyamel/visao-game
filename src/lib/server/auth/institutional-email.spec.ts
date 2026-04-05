import { describe, expect, it } from 'vitest';
import { isUfopInstitutionalEmail } from './institutional-email';

describe('isUfopInstitutionalEmail', () => {
	it('accepts the UFOP root domain', () => {
		expect(isUfopInstitutionalEmail('lucas@ufop.edu.br')).toBe(true);
	});

	it('accepts UFOP subdomains', () => {
		expect(isUfopInstitutionalEmail('lucas.camelo@aluno.ufop.edu.br')).toBe(true);
		expect(isUfopInstitutionalEmail('lucas@iceb.ufop.edu.br')).toBe(true);
	});

	it('rejects unrelated domains', () => {
		expect(isUfopInstitutionalEmail('lucas@gmail.com')).toBe(false);
		expect(isUfopInstitutionalEmail('lucas@fake-ufop.edu.br')).toBe(false);
		expect(isUfopInstitutionalEmail(null)).toBe(false);
	});
});
