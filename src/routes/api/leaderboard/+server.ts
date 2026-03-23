import { json, error } from '@sveltejs/kit';
import { players } from '$lib/server/db/schema';
import { COURSES } from '$lib/constants';
import { eq, desc, and, like } from 'drizzle-orm';
import type { InferSelectModel } from 'drizzle-orm';

type Player = InferSelectModel<typeof players>;

// Institutional rank requires verified email with @ufop.edu.br domain
const isUfop = and(eq(players.email_verified, true), like(players.email, '%@ufop.edu.br'));

export async function GET({ url, locals }) {
	const mode = url.searchParams.get('mode') || 'geral';
	const db = locals.db;

	try {
		if (mode === 'geral') {
			const data = await db.select().from(players).orderBy(desc(players.best_score)).limit(10);
			return json({
				mode: 'geral',
				individual: data.map((p: Player, i: number) => ({
					rank: i + 1,
					name: p.name,
					course: p.course,
					score: p.best_score,
					verified: p.email_verified && p.email?.endsWith('@ufop.edu.br')
				}))
			});
		}

		if (mode === 'verificado') {
			// Top 10 UFOP-verified players
			const data = await db
				.select()
				.from(players)
				.where(isUfop)
				.orderBy(desc(players.best_score))
				.limit(10);

			const individual = data.map((p: Player, i: number) => ({
				rank: i + 1,
				name: p.name,
				course: p.course,
				score: p.best_score,
				verified: true
			}));

			// Course rankings: best verified score per course
			const courses = await Promise.all(
				COURSES.map(async (course) => {
					const top = await db
						.select()
						.from(players)
						.where(and(isUfop, eq(players.course, course)))
						.orderBy(desc(players.best_score))
						.limit(5);
					return {
						course,
						top: top.map((p: Player, i: number) => ({
							rank: i + 1,
							name: p.name,
							score: p.best_score,
							verified: true
						}))
					};
				})
			);

			return json({ mode: 'verificado', individual, courses });
		}

		throw error(400, 'Invalid mode. Use geral or verificado');
	} catch (err: unknown) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
