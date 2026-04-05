/**
 * Returns true when the normalized email belongs to the UFOP domain or one of
 * its subdomains, such as `aluno.ufop.edu.br`.
 */
export function isUfopInstitutionalEmail(emailNormalized: string | null | undefined): boolean {
	if (!emailNormalized) {
		return false;
	}

	const [, domain = ''] = emailNormalized.split('@');
	return domain === 'ufop.edu.br' || domain.endsWith('.ufop.edu.br');
}
