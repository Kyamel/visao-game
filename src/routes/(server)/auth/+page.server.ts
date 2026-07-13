import type { PageServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';

export const load: PageServerLoad = ({ url }) => {
	const nextUrl = new URL(url);
	const mode = url.searchParams.get('mode');
	const token = url.searchParams.get('token');
	const verified = url.searchParams.get('verified');
	const reset = url.searchParams.get('reset');

	if (verified === 'true' || verified === 'false') {
		nextUrl.pathname = '/verify';
		nextUrl.search = '';
		nextUrl.searchParams.set('verified', verified);
		throw redirect(308, `${nextUrl.pathname}${nextUrl.search}`);
	}

	if (mode === 'reset') {
		nextUrl.pathname = '/recover';
		nextUrl.search = '';
		if (token) {
			nextUrl.searchParams.set('token', token);
		}
		throw redirect(308, `${nextUrl.pathname}${nextUrl.search}`);
	}

	if (mode === 'register') {
		throw redirect(308, '/signup');
	}

	if (mode === 'forgot') {
		throw redirect(308, '/recover');
	}

	if (reset === 'success') {
		throw redirect(308, '/login?reset=success');
	}

	throw redirect(308, '/login');
};
