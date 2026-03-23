import { json, error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { players } from '$lib/server/db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET({ url }) {
	const mode = url.searchParams.get('mode') || 'geral';

	try {
		if (mode === 'geral') {
			const leaderboardData = await db.select().from(players).orderBy(desc(players.best_score)).limit(10);
			const leaderboard = leaderboardData.map((p, index) => ({
				rank: index + 1,
				name: p.name,
				course: p.course,
				score: p.best_score,
				verified: p.email_verified,
			}));

			return json({
				mode: 'geral',
				individual: leaderboard,
			});
		} else if (mode === 'verificado') {
			const individualData = await db.select().from(players).where(eq(players.email_verified, true)).orderBy(desc(players.best_score)).limit(10);
			const individual = individualData.map((p, index) => ({
				rank: index + 1,
				name: p.name,
				course: p.course,
				score: p.best_score,
				verified: p.email_verified,
			}));

			return json({
				mode: 'verificado',
				individual,
			});
			// courses section temporarily removed to resolve compilation errors
		} else {
			throw error(400, 'Invalid mode');
		}
	} catch (err) {
		console.error(err);
		throw error(500, 'Internal server error');
	}
}