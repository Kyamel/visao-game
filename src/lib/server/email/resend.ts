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

export async function sendPasswordResetEmail(input: {
	apiKey?: string;
	from?: string;
	baseUrl: string;
	to: string;
	username: string;
	token: string;
}): Promise<void> {
	const resetUrl = new URL('/auth', input.baseUrl);
	resetUrl.searchParams.set('mode', 'reset');
	resetUrl.searchParams.set('token', input.token);

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Redefina sua senha no Visao Junior Challenge',
		html: `
			<div style="font-family: sans-serif; line-height: 1.6;">
				<h1>Redefinição de senha</h1>
				<p>Oi, ${input.username}.</p>
				<p>Recebemos um pedido para redefinir a senha da sua conta.</p>
				<p>Use o link abaixo para criar uma nova senha:</p>
				<p><a href="${resetUrl.toString()}">${resetUrl.toString()}</a></p>
				<p>Se você não pediu essa alteração, ignore este email.</p>
			</div>
		`,
		text: [
			`Oi, ${input.username}.`,
			'Recebemos um pedido para redefinir a senha da sua conta.',
			'Acesse o link abaixo para criar uma nova senha:',
			resetUrl.toString(),
			'Se você não pediu essa alteração, ignore este email.'
		].join('\n')
	});
}

export async function sendNewDeviceLoginEmail(input: {
	apiKey?: string;
	from?: string;
	baseUrl: string;
	to: string;
	username: string;
	deviceLabel: string;
	occurredAt: string;
}): Promise<void> {
	const accountUrl = new URL('/auth', input.baseUrl);

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Novo dispositivo conectado na sua conta',
		html: `
			<div style="font-family: sans-serif; line-height: 1.6;">
				<h1>Novo login detectado</h1>
				<p>Oi, ${input.username}.</p>
				<p>Detectamos um login em um novo dispositivo na sua conta.</p>
				<ul>
					<li><strong>Dispositivo:</strong> ${input.deviceLabel}</li>
					<li><strong>Quando:</strong> ${input.occurredAt}</li>
				</ul>
				<p>Se foi você, não precisa fazer nada.</p>
				<p>Se você não reconhece esse acesso, recomendamos redefinir sua senha:</p>
				<p><a href="${accountUrl.toString()}">${accountUrl.toString()}</a></p>
			</div>
		`,
		text: [
			`Oi, ${input.username}.`,
			'Detectamos um login em um novo dispositivo na sua conta.',
			`Dispositivo: ${input.deviceLabel}`,
			`Quando: ${input.occurredAt}`,
			'Se você não reconhece esse acesso, recomendamos redefinir sua senha em:',
			accountUrl.toString()
		].join('\n')
	});
}
