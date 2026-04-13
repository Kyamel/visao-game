import { dev } from '$app/environment';
import { logoTextUrl } from '$lib/assets/visao';

function ctaButton(href: string, label: string): string {
	return `
		<div style="text-align: center; margin: 32px 0;">
			<a href="${href}" style="
				display: inline-block;
				background-color: #e8b400;
				color: #000;
				font-weight: 700;
				font-size: 16px;
				text-decoration: none;
				padding: 14px 32px;
				border-radius: 6px;
				letter-spacing: 0.5px;
			">${label}</a>
		</div>
	`;
}

function emailLayout(input: { logoUrl: string; title: string; body: string }): string {
	return `
		<!DOCTYPE html>
		<html lang="pt-BR">
		<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
		<body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: Arial, Helvetica, sans-serif;">
			<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f5; padding: 40px 16px;">
				<tr><td align="center">
					<table width="100%" style="max-width: 560px; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
						<!-- Header -->
						<tr>
							<td style="background-color: #0a0a14; padding: 28px 40px; text-align: center;">
								<img src="${input.logoUrl}" alt="Visão Júnior" height="44" style="display: block; margin: 0 auto;">
							</td>
						</tr>
						<!-- Body -->
						<tr>
							<td style="padding: 40px 40px 32px; color: #1a1a2e; font-size: 15px; line-height: 1.7;">
								<h2 style="margin: 0 0 24px; font-size: 22px; color: #0a0a14;">${input.title}</h2>
								${input.body}
							</td>
						</tr>
						<!-- Footer -->
						<tr>
							<td style="background-color: #1a7a4a; padding: 20px 40px; text-align: center;">
								<p style="margin: 0; font-size: 12px; color: #ffffff;">© ${new Date().getFullYear()} Visão Júnior. Todos os direitos reservados.</p>
							</td>
						</tr>
					</table>
				</td></tr>
			</table>
		</body>
		</html>
	`;
}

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
	const logoUrl = new URL(logoTextUrl, input.baseUrl).toString();

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Confirme seu email — Visão Júnior Challenge',
		html: emailLayout({
			logoUrl,
			title: 'Confirme seu e-mail',
			body: `
				<p style="margin: 0 0 16px;">Olá, <strong>${input.username}</strong>!</p>
				<p style="margin: 0 0 24px;">Clique no botão abaixo para confirmar seu e-mail e liberar todos os recursos da sua conta no <strong>Visão Júnior Challenge</strong>.</p>
				${ctaButton(confirmUrl.toString(), 'Confirmar e-mail')}
				<p style="margin: 24px 0 0; font-size: 13px; color: #888;">Se você não criou essa conta, pode ignorar este e-mail com segurança.</p>
			`
		}),
		text: [
			`Olá, ${input.username}!`,
			'Confirme seu e-mail no Visão Júnior Challenge acessando:',
			confirmUrl.toString(),
			'Se você não criou essa conta, ignore este e-mail.'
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
	const resetUrl = new URL('/recover', input.baseUrl);
	resetUrl.searchParams.set('token', input.token);
	const logoUrl = new URL(logoTextUrl, input.baseUrl).toString();

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Redefinição de senha — Visão Júnior Challenge',
		html: emailLayout({
			logoUrl,
			title: 'Redefinição de senha',
			body: `
				<p style="margin: 0 0 16px;">Olá, <strong>${input.username}</strong>!</p>
				<p style="margin: 0 0 24px;">Recebemos um pedido para redefinir a senha da sua conta. Clique no botão abaixo para criar uma nova senha:</p>
				${ctaButton(resetUrl.toString(), 'Redefinir senha')}
				<p style="margin: 24px 0 0; font-size: 13px; color: #888;">Se você não solicitou essa alteração, pode ignorar este e-mail com segurança — sua senha permanece a mesma.</p>
			`
		}),
		text: [
			`Olá, ${input.username}!`,
			'Recebemos um pedido para redefinir a senha da sua conta.',
			'Acesse o link abaixo para criar uma nova senha:',
			resetUrl.toString(),
			'Se você não pediu essa alteração, ignore este e-mail.'
		].join('\n')
	});
}

export async function sendBugReportEmail(input: {
	apiKey?: string;
	from?: string;
	to?: string;
	runId: string;
	status: number;
	responseHeaders: Record<string, string>;
	payload: unknown;
}): Promise<void> {
	const headerRows = Object.entries(input.responseHeaders)
		.map(
			([k, v]) =>
				`<tr><td style="padding:3px 8px;font-size:13px;color:#555;white-space:nowrap;">${k}</td><td style="padding:3px 8px;font-size:13px;word-break:break-all;">${v}</td></tr>`
		)
		.join('');

	const payloadJson = JSON.stringify(input.payload, null, 2);
	// Truncate if very large to avoid email limits
	const payloadTruncated =
		payloadJson.length > 80_000 ? payloadJson.slice(0, 80_000) + '\n\n... [truncado]' : payloadJson;

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to ?? 'bugs@mail.visaojunior.com.br',
		subject: `[Bug] Submit ${input.status} — run ${input.runId}`,
		html: `
			<div style="font-family:monospace;font-size:14px;color:#1a1a1a;">
				<h2 style="font-family:sans-serif;">Submit falhou com status ${input.status}</h2>
				<p style="font-family:sans-serif;"><strong>Run ID:</strong> ${input.runId}</p>

				<h3 style="font-family:sans-serif;margin-top:24px;">Response headers</h3>
				<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;background:#f4f4f5;border-radius:6px;overflow:hidden;">
					${headerRows}
				</table>

				<h3 style="font-family:sans-serif;margin-top:24px;">Request payload</h3>
				<pre style="background:#f4f4f5;padding:16px;border-radius:6px;overflow:auto;font-size:12px;white-space:pre-wrap;word-break:break-all;">${payloadTruncated}</pre>
			</div>
		`,
		text: [
			`Submit falhou com status ${input.status}`,
			`Run ID: ${input.runId}`,
			'',
			'=== Response headers ===',
			...Object.entries(input.responseHeaders).map(([k, v]) => `${k}: ${v}`),
			'',
			'=== Request payload ===',
			payloadTruncated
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
	const accountUrl = new URL('/recover', input.baseUrl);
	const logoUrl = new URL(logoTextUrl, input.baseUrl).toString();

	await sendEmail({
		apiKey: input.apiKey,
		from: input.from,
		to: input.to,
		subject: 'Novo dispositivo conectado — Visão Júnior Challenge',
		html: emailLayout({
			logoUrl,
			title: 'Novo login detectado',
			body: `
				<p style="margin: 0 0 16px;">Olá, <strong>${input.username}</strong>!</p>
				<p style="margin: 0 0 16px;">Detectamos um acesso em um novo dispositivo na sua conta:</p>
				<table style="width: 100%; background: #f4f4f5; border-radius: 6px; padding: 16px; margin: 0 0 24px; font-size: 14px;" cellpadding="0" cellspacing="0">
					<tr><td style="padding: 4px 0;"><strong>Dispositivo:</strong></td><td style="padding: 4px 0;">${input.deviceLabel}</td></tr>
					<tr><td style="padding: 4px 0;"><strong>Quando:</strong></td><td style="padding: 4px 0;">${input.occurredAt}</td></tr>
				</table>
				<p style="margin: 0 0 24px;">Caso não reconheça esse acesso, recomendamos redefinir sua senha imediatamente:</p>
				${ctaButton(accountUrl.toString(), 'Redefinir senha')}
				<p style="margin: 24px 0 0; font-size: 13px; color: #888;">Se foi você quem acessou, pode ignorar este e-mail com segurança.</p>
			`
		}),
		text: [
			`Olá, ${input.username}!`,
			'Detectamos um acesso em um novo dispositivo na sua conta.',
			`Dispositivo: ${input.deviceLabel}`,
			`Quando: ${input.occurredAt}`,
			'Se você não reconhece esse acesso, recomendamos redefinir sua senha em:',
			accountUrl.toString()
		].join('\n')
	});
}
