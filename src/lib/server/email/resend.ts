import { dev } from '$app/environment';

type SendEmailInput = {
	apiKey?: string;
	from?: string;
	to: string;
	subject: string;
	html: string;
	text: string;
};

export async function sendEmail(input: SendEmailInput): Promise<void> {
	if (!input.apiKey || !input.from) {
		if (dev) {
			console.info('[email:dev-fallback]', {
				to: input.to,
				subject: input.subject,
				text: input.text
			});
			return;
		}

		throw new Error('RESEND_API_KEY and RESEND_FROM_EMAIL are required to send email.');
	}

	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			authorization: `Bearer ${input.apiKey}`,
			'content-type': 'application/json'
		},
		body: JSON.stringify({
			from: input.from,
			to: [input.to],
			subject: input.subject,
			html: input.html,
			text: input.text
		})
	});

	if (!response.ok) {
		const body = await response.text();
		throw new Error(`Resend request failed with ${response.status}: ${body}`);
	}
}

export async function sendVerificationEmail(input: {
	apiKey?: string;
	from?: string;
	baseUrl: string;
	to: string;
	username: string;
	token: string;
}): Promise<void> {
	const confirmUrl = new URL('/api/auth/confirm', input.baseUrl);
	confirmUrl.searchParams.set('token', input.token);

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Confirme seu email no Visao Junior Challenge',
		html: `
			<div style="font-family: sans-serif; line-height: 1.6;">
				<h1>Confirme seu email</h1>
				<p>Oi, ${input.username}.</p>
				<p>Use o link abaixo para confirmar seu email e liberar os recursos da sua conta.</p>
				<p><a href="${confirmUrl.toString()}">${confirmUrl.toString()}</a></p>
				<p>Se você não criou essa conta, ignore este email.</p>
			</div>
		`,
		text: [
			`Oi, ${input.username}.`,
			'Confirme seu email no Visao Junior Challenge acessando:',
			confirmUrl.toString()
		].join('\n')
	});
}
