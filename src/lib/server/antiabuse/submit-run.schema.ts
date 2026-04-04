import { z } from 'zod';
import { COURSES } from '$lib/constants';
import { MAX_TICKS } from '$lib/engine/v-1.0.0/constants';
import { EndReason } from '$lib/engine/v-1.0.0/types';

const inputFrameSchema = z.object({
	tick: z.number().int().min(0),
	buttons: z.number().int().min(0).max(15)
});

export const submitRunSchema = z.object({
	runId: z.uuid(),
	submitToken: z.uuid(),
	finalTick: z.number().int().min(0).max(MAX_TICKS),
	inputs: z.array(inputFrameSchema).max(MAX_TICKS),
	anonymousProfile: z
		.object({
			name: z.string().min(1).max(64),
			course: z.enum(COURSES)
		})
		.nullable()
		.optional(),
	clientSummary: z.object({
		score: z.number().int().min(0),
		durationMs: z.number().int().min(0),
		reason: z.enum([EndReason.Death, EndReason.Finished, EndReason.Timeout])
	})
});

export type SubmitRunInput = z.infer<typeof submitRunSchema>;
