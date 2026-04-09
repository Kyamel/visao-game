type RuntimeEnv = {
	APP_BASE_URL?: string;
	RESEND_API_KEY?: string;
	RESEND_FROM_EMAIL?: string;
};

export function getRuntimeEnv(platform?: App.Platform): RuntimeEnv {
	return {
		APP_BASE_URL: platform?.env?.APP_BASE_URL ?? process.env.APP_BASE_URL,
		RESEND_API_KEY: platform?.env?.RESEND_API_KEY ?? process.env.RESEND_API_KEY,
		RESEND_FROM_EMAIL: platform?.env?.RESEND_FROM_EMAIL ?? process.env.RESEND_FROM_EMAIL
	};
}
